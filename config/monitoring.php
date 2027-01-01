<?php

return [

    // Private, loopback and link-local addresses are refused, so a member of one team cannot use the
    // monitors to look into the network the app runs in. Switch on only for a self-hosted install.
    'allow_private' => (bool) env('MONITORING_ALLOW_PRIVATE', false),

    'max_per_team' => (int) env('MONITORING_MAX_PER_TEAM', 50),

    // Firewalls of many websites answer 403 to anything that does not look like a browser.
    'user_agent' => env('MONITORING_USER_AGENT') ?: 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36 RackAtlas-Monitor/1.0',

    'max_status_pages_per_team' => 5,

    // What teams point the CNAME record of their own status page domain to. Empty = the host of APP_URL.
    'status_cname_target' => env('STATUS_PAGE_CNAME_TARGET'),

    // How long the results of single checks are kept.
    'keep_days' => 7,

];
