export type NginxPoint = {
    t: number;
    requests: number;
    bytes: number;
    status_2xx: number;
    status_3xx: number;
    status_4xx: number;
    status_5xx: number;
    bots: number;
    time_avg: number | null;
    time_max: number | null;
    connections: number | null;
    peak: number | null;
    ips: number | null;
};

export type NginxTopRow = {
    value: string;
    site: string;
    requests: number;
    bytes: number;
};

export type NginxSite = {
    site: string;
    requests: number;
    bytes: number;
    status_4xx: number;
    status_5xx: number;
    time_avg: number | null;
};

export type NginxReport = {
    range: string;
    bucket_seconds: number;
    points: NginxPoint[];
    totals: {
        requests: number;
        bytes: number;
        status_2xx: number;
        status_3xx: number;
        status_4xx: number;
        status_5xx: number;
        bots: number;
        timed_requests: number;
        slow: number;
        time_avg: number | null;
        time_max: number | null;
        peak: number | null;
        ips: number | null;
    };
    sites: NginxSite[];
    tops: Record<
        | 'url'
        | 'ip'
        | 'agent'
        | 'referrer'
        | 'method'
        | 'code'
        | 'notfound'
        | 'servererror'
        | 'slow'
        | 'country',
        NginxTopRow[]
    >;
    has_data: boolean;
    generated_at: string;
};

export type NginxServer = {
    id: number;
    name: string;
    enabled: boolean;
    info: {
        state: string | null;
        version: string | null;
        stub: {
            active: number;
            reading: number;
            writing: number;
            waiting: number;
        } | null;
        skipped: number;
        errors: { level: string; count: number; message: string }[];
        error: string | null;
        checked_at: string;
    } | null;
    agent_version: string | null;
    outdated: boolean;
};

export type NginxOverviewRow = {
    id: number;
    name: string;
    enabled: boolean;
    state: string | null;
    error: string | null;
    requests: number;
    bytes: number;
    status_4xx: number;
    status_5xx: number;
};

export type NginxLoad = {
    now_rps: number | null;
    usual_rps: number | null;
    address: { ip: string; requests: number; share: number } | null;
    alerts: {
        key: string;
        context: Record<string, string | number> | null;
        opened_at: string;
    }[];
    tcp: {
        t: number;
        new_connections: number | null;
        syn_recv: number | null;
        conntrack_pct: number | null;
    }[];
    packets: { t: number; value: number }[];
    cpu: { t: number; value: number | null }[];
};
