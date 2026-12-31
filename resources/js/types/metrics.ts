export type MetricsRange = '1h' | '6h' | '24h' | '7d' | '30d';

export type MetricsPoint = {
    t: number;
    samples: number;
    cpu_avg: number | null;
    cpu_max: number | null;
    ram_avg: number | null;
    ram_max: number | null;
    swap: number | null;
    net_rx_avg: number | null;
    net_rx_max: number | null;
    net_tx_avg: number | null;
    net_tx_max: number | null;
    net_rx_sum: number | null;
    net_tx_sum: number | null;
    load_1: number | null;
    load_5: number | null;
    load_15: number | null;
    cores: number;
    boot_min: number;
    boot_max: number;
};

export type MetricsDiskPoint = {
    t: number;
    pct: number | null;
    used: number;
    total: number;
};

export type MetricsIncident = {
    id: number;
    type: 'offline' | 'resource' | 'service' | 'log' | 'anomaly' | 'web';
    key: string;
    context: Record<string, string | number> | null;
    opened_at: string;
    resolved_at: string | null;
};

export type MetricsReport = {
    range: MetricsRange;
    bucket_seconds: number;
    points: MetricsPoint[];
    disks: Record<string, MetricsDiskPoint[]>;
    forecast: Record<string, { per_day: number; days: number | null }>;
    traffic: { rx: number; tx: number } | null;
    restarts: number[];
    availability: number | null;
    incidents: MetricsIncident[];
    generated_at: string;
};

export type MetricsCurrent = {
    collected_at: string;
    cpu_percent: number;
    cpu_cores: number;
    load_1: number;
    load_5: number;
    load_15: number;
    memory_total: number;
    memory_used: number;
    swap_total: number;
    swap_used: number;
    uptime_seconds: number;
    disks: {
        mount: string;
        device: string;
        filesystem: string;
        total_bytes: number;
        used_bytes: number;
    }[];
};

export type MetricsServer = {
    id: number;
    name: string;
    status: 'unknown' | 'online' | 'offline';
    auth_type: string;
    agent_version: string | null;
    last_seen_at: string | null;
};

export type MetricsProcess = {
    name: string;
    count: number;
    /** Share of the whole server, percent. */
    cpu: number;
    /** Bytes (PSS). */
    memory: number;
};

export type MetricsProcessSample = {
    collected_at: string;
    cpu_percent: number;
    memory_used: number;
    memory_total: number;
    processes: MetricsProcess[];
};

export type FleetPoint = {
    t: number;
    samples: number;
    cpu: number | null;
    cpu_max: number | null;
    ram: number | null;
    rx: number | null;
    tx: number | null;
};

export type FleetServer = {
    id: number;
    name: string;
    status: 'unknown' | 'online' | 'offline';
    last_seen_at: string | null;
    open_alerts: number;
    availability: number | null;
    current: {
        collected_at: string;
        cpu_percent: number;
        cpu_cores: number;
        load_1: number;
        memory_total: number;
        memory_used: number;
        net_rx_bps: number | null;
        net_tx_bps: number | null;
        uptime_seconds: number;
        disks: { mount: string; total_bytes: number; used_bytes: number }[];
    } | null;
    points: FleetPoint[];
};

export type FleetReport = {
    range: MetricsRange;
    bucket_seconds: number;
    generated_at: string;
    servers: FleetServer[];
};
