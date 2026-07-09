<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Models\Booking;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Http\JsonResponse;

class AccountController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $role = $request->query('role');
        
        $query = User::query();
        if ($role) {
            $query->where('role', $role);
        }
        
        $users = $query->orderBy('nama', 'asc')->get();
        
        return response()->json([
            'success' => true,
            'data'    => $users
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $request->validate([
            'nama'     => 'required|string|max:255',
            'email'    => 'required|string|email|max:255|unique:users',
            'password' => 'required|string|min:6',
            'role'     => 'required|in:admin_travel,admin_keuangan,admin_perlengkapan,manager,mitra,jamaah,agent'
        ]);

        $user = User::create([
            'nama'     => $request->nama,
            'email'    => $request->email,
            'password' => $request->password, // Password hashed automatically in Laravel 10 due to casts
            'role'     => $request->role,
            // Additional fields for jamaah manual register
            'nik'           => $request->nik,
            'no_hp'         => $request->no_hp,
            'jenis_kelamin' => $request->jenis_kelamin,
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Akun berhasil dibuat',
            'data'    => $user
        ], 201);
    }

    public function destroy($id): JsonResponse
    {
        $user = User::findOrFail($id);
        
        // Prevent deleting self or superadmins if needed
        if (auth()->id() === $user->id) {
            return response()->json(['success' => false, 'message' => 'Tidak dapat menghapus akun sendiri'], 400);
        }
        
        $user->delete();
        
        return response()->json([
            'success' => true,
            'message' => 'Akun berhasil dihapus'
        ]);
    }

    // Mendaftarkan jamaah secara manual beserta booking
    public function manualRegisterJamaah(Request $request): JsonResponse
    {
        $request->validate([
            'nama'      => 'required|string',
            'email'     => 'required|email|unique:users,email',
            'no_hp'     => 'nullable|string',
            'nik'       => 'nullable|string|max:20|unique:users,nik',
            'jadwal_id' => 'required|exists:jadwal,id',
            'tipe_kamar'=> 'required|in:quad,triple,double',
            'dp_masuk'  => 'nullable|numeric|min:0',
        ]);

        try {
            $result = \Illuminate\Support\Facades\DB::transaction(function () use ($request) {
                // 1. Buat Akun Jamaah
                $user = User::create([
                    'nama'     => $request->nama,
                    'email'    => $request->email,
                    'password' => 'jamaah123', // auto-hashed
                    'role'     => 'jamaah',
                    'no_hp'    => $request->no_hp,
                    'nik'      => $request->nik,
                ]);

                // 2. Buat Booking
                $jadwal = \App\Models\Jadwal::with('paket')->lockForUpdate()->findOrFail($request->jadwal_id);
                
                // Cek Kuota
                if ($jadwal->sisa_kuota < 1) {
                    throw new \Exception('Kuota jadwal sudah penuh', 400);
                }

                $harga = $jadwal->paket->{"harga_{$request->tipe_kamar}"} ?? $jadwal->paket->harga;

                $dpMasuk = $request->dp_masuk ?? 0;
                $dpMinimum = $jadwal->paket->dp_minimum ?? 0;
                $status = 'pending';
                
                if ($dpMasuk > 0) {
                    $status = ($dpMasuk >= $dpMinimum) ? 'confirmed' : 'waiting_payment';
                }

                $booking = Booking::create([
                    'user_id'       => $user->id,
                    'jadwal_id'     => $jadwal->id,
                    'status'        => $status,
                    'tipe_kamar'    => $request->tipe_kamar,
                    'total_harga'   => $harga,
                    'total_dibayar' => $dpMasuk,
                    'status_dokumen'=> 'incomplete'
                ]);

                if ($dpMasuk > 0) {
                    $pembayaran = \App\Models\Pembayaran::create([
                        'booking_id'          => $booking->id,
                        'jenis_pembayaran'    => 'dp',
                        'nominal'             => $dpMasuk,
                        'bukti_transfer_path' => 'manual_offline',
                        'status_pembayaran'   => 'verified',
                        'keterangan'          => 'DP Manual saat Pendaftaran Offline',
                        'verified_by'         => $request->user()->id ?? 1,
                        'verified_at'         => now(),
                    ]);

                    // Catat ke Pemasukan
                    \App\Models\Pemasukan::create([
                        'jadwal_id'     => $booking->jadwal_id,
                        'pembayaran_id' => $pembayaran->id,
                        'sumber'        => 'pembayaran_jamaah',
                        'deskripsi'     => 'DP Manual: ' . $user->nama,
                        'nominal'       => $dpMasuk,
                        'tanggal'       => now(),
                        'created_by'    => $request->user()->id ?? 1,
                    ]);
                }

                // Kurangi kuota
                $jadwal->decrement('sisa_kuota');

                return ['user' => $user, 'booking' => $booking];
            });

            return response()->json([
                'success' => true,
                'message' => 'Jamaah dan Booking berhasil dibuat secara manual',
                'data'    => $result
            ], 201);

        } catch (\Exception $e) {
            $code = $e->getCode();
            $statusCode = (is_numeric($code) && $code >= 400 && $code <= 599) ? (int)$code : 500;
            
            return response()->json([
                'success' => false,
                'message' => 'Terjadi kesalahan: ' . $e->getMessage()
            ], $statusCode);
        }
    }
}
