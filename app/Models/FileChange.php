<?php

namespace App\Models;

use Database\Factories\FileChangeFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * One file that was added, modified or deleted in a watched directory of a server. The changes found by one scan
 * hang on one entry of the server log, which is the message the team sees and resolves; they are deleted with it.
 *
 * @property int $id
 * @property int $server_id
 * @property int $server_log_id
 * @property string $kind added, modified or deleted
 * @property string $path
 * @property int|null $size
 * @property Carbon|null $modified_at
 * @property string|null $mode
 * @property string|null $owner
 * @property string|null $group
 * @property string|null $sha256
 * @property int|null $previous_size
 * @property string|null $previous_mode
 * @property string|null $previous_owner
 * @property string|null $previous_group
 * @property Carbon $detected_at
 */
#[Fillable([
    'server_id', 'server_log_id', 'kind', 'path', 'size', 'modified_at', 'mode', 'owner', 'group', 'sha256',
    'previous_size', 'previous_mode', 'previous_owner', 'previous_group', 'detected_at',
])]
class FileChange extends Model
{
    /** @use HasFactory<FileChangeFactory> */
    use HasFactory;

    public const KINDS = ['added', 'modified', 'deleted'];

    public $timestamps = false;

    protected function casts(): array
    {
        return [
            'size' => 'integer',
            'previous_size' => 'integer',
            'modified_at' => 'datetime',
            'detected_at' => 'datetime',
        ];
    }

    /**
     * @return BelongsTo<Server, $this>
     */
    public function server(): BelongsTo
    {
        return $this->belongsTo(Server::class);
    }

    /**
     * @return BelongsTo<ServerLog, $this>
     */
    public function log(): BelongsTo
    {
        return $this->belongsTo(ServerLog::class, 'server_log_id');
    }
}
