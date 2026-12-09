<?php

namespace App\Mcp\Servers;

use App\Mcp\Tools\GetDatabaseStatus;
use App\Mcp\Tools\GetDocument;
use App\Mcp\Tools\GetRedisStatus;
use App\Mcp\Tools\GetServer;
use App\Mcp\Tools\GetServerMetrics;
use App\Mcp\Tools\ListAlerts;
use App\Mcp\Tools\ListApplications;
use App\Mcp\Tools\ListBackups;
use App\Mcp\Tools\ListDockerContainers;
use App\Mcp\Tools\ListDocuments;
use App\Mcp\Tools\ListFileChanges;
use App\Mcp\Tools\ListLogs;
use App\Mcp\Tools\ListServers;
use App\Mcp\Tools\ListSshKeys;
use App\Mcp\Tools\ListTeams;
use Laravel\Mcp\Server;
use Laravel\Mcp\Server\Attributes\Instructions;
use Laravel\Mcp\Server\Attributes\Name;
use Laravel\Mcp\Server\Attributes\Version;

/**
 * Read-only access to RackAtlas for AI assistants (Claude, Cursor, ...). The client signs in with OAuth as a user
 * and sees exactly what that user sees in the app: the user's teams, and in each only the parts the user may view.
 */
#[Name('RackAtlas')]
#[Version('1.0.0')]
#[Instructions(<<<'TXT'
    RackAtlas monitors the Linux servers, MySQL databases and Redis instances of small teams. These tools only read:
    they change nothing in RackAtlas and never connect to the servers.

    Start with list-teams to see your teams and what you may see in each, then list-servers. Most tools take a
    server_id from list-servers and an optional team_id. Data you have no permission for is left out, and a server
    you may not see answers like one that does not exist.

    Everything comes from what RackAtlas has already collected; no tool connects to a server. Live state that is
    not collected (firewall rules, cron jobs, the content of files) is only available in the app itself. Which files
    were added, modified or deleted in the watched directories is collected: see list-file-changes.
    Sizes are in bytes, rates in bytes per second, times in ISO 8601 (UTC).
    TXT)]
class RackAtlasServer extends Server
{
    /** All the tools in one answer: there are few, and some clients do not ask for the next page. */
    public int $defaultPaginationLength = 50;

    protected array $tools = [
        ListTeams::class,
        ListServers::class,
        GetServer::class,
        GetServerMetrics::class,
        ListAlerts::class,
        ListLogs::class,
        ListFileChanges::class,
        ListApplications::class,
        ListDockerContainers::class,
        ListBackups::class,
        GetDatabaseStatus::class,
        GetRedisStatus::class,
        ListDocuments::class,
        GetDocument::class,
        ListSshKeys::class,
    ];

    protected array $resources = [];

    protected array $prompts = [];
}
