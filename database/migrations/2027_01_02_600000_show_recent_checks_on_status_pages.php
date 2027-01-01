<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        // A history of 0 days means the single checks, as on the list of monitors. The daily bars of the
        // pages made so far have hardly any days to show yet.
        DB::table('status_pages')->update(['history_days' => 0]);
    }

    public function down(): void
    {
        DB::table('status_pages')->where('history_days', 0)->update(['history_days' => 30]);
    }
};
