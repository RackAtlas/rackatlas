<?php

namespace App\Enums;

enum MonitorType: string
{
    case Http = 'http';
    case Ping = 'ping';
    case Port = 'port';
}
