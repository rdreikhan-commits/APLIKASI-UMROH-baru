<?php
use Illuminate\Support\Facades\DB;

DB::statement("UPDATE bookings b JOIN users u ON b.user_id = u.id SET b.status_dokumen = 'review' WHERE u.status_dokumen = 'review' AND b.status_dokumen IN ('pending', 'incomplete')");

echo "Sync done.\n";
