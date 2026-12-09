<?php

use App\Http\Middleware\LogMcpRequest;
use App\Mcp\Servers\RackAtlasServer;
use Laravel\Mcp\Facades\Mcp;
use Laravel\Mcp\Server\Registrar;
use Laravel\Passport\Http\Middleware\CheckToken;

// OAuth discovery (.well-known) and dynamic client registration, so Claude, Cursor and the like connect on their own.
Mcp::oauthRoutes();

// The MCP server: the client signs in as a user with an OAuth token (or a personal token from the settings).
Mcp::web('mcp', RackAtlasServer::class)
    ->middleware(['auth:api', CheckToken::using(Registrar::OAUTH_SCOPE), 'throttle:mcp', LogMcpRequest::class])
    ->name('mcp');
