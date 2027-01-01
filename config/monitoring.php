<?php

return [

    // Private, loopback and link-local addresses are refused, so a member of one team cannot use the
    // monitors to look into the network the app runs in. Switch on only for a self-hosted install.
    'allow_private' => (bool) env('MONITORING_ALLOW_PRIVATE', false),

    'max_per_team' => (int) env('MONITORING_MAX_PER_TEAM', 50),

    // How long the results of single checks are kept.
    'keep_days' => 7,

];
