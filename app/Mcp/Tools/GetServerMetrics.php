<?php

namespace App\Mcp\Tools;

use App\Services\Api\MetricSeries;
use Illuminate\Contracts\JsonSchema\JsonSchema;
use Illuminate\Support\Carbon;
use Illuminate\Validation\Rule;
use Laravel\Mcp\Request;
use Laravel\Mcp\Response;
use Laravel\Mcp\Server\Attributes\Description;

#[Description('The history of CPU, memory, load and network of one server, one row per time bucket, and optionally the disk usage per mount point. The last 24 hours by default.')]
class GetServerMetrics extends RackAtlasTool
{
    public function handle(Request $request, MetricSeries $series): Response
    {
        $request->validate([
            'server_id' => ['required', 'integer'],
            'from' => ['nullable', 'date'],
            'to' => ['nullable', 'date'],
            'interval' => ['nullable', 'integer', Rule::in(MetricSeries::INTERVALS)],
            'include_disks' => ['nullable', 'boolean'],
        ]);

        $server = $this->serverPermitting($this->user($request), (int) $request->get('server_id'), 'metrics.view');

        if ($server === null) {
            return Response::error('No server with this id whose metrics you may see.');
        }

        $to = $request->get('to') ? Carbon::parse($request->get('to')) : now();
        $from = $request->get('from') ? Carbon::parse($request->get('from')) : $to->subDay();

        if ($from->gte($to)) {
            return Response::error('"from" must be before "to".');
        }

        if ($from->diffInDays($to, true) > MetricSeries::MAX_RANGE_DAYS) {
            return Response::error('The range may be at most '.MetricSeries::MAX_RANGE_DAYS.' days.');
        }

        $interval = (int) ($request->get('interval') ?: MetricSeries::defaultInterval($from, $to));

        if ($from->diffInSeconds($to, true) / $interval > MetricSeries::MAX_POINTS) {
            return Response::error('The range holds more than '.MetricSeries::MAX_POINTS.' points, use a larger interval.');
        }

        return Response::json([
            'server' => ['id' => $server->id, 'name' => $server->name],
            'from' => $from->toIso8601String(),
            'to' => $to->toIso8601String(),
            'interval_seconds' => $interval,
            'points' => $series->points($server, $from, $to, $interval),
            'disks' => $request->get('include_disks') ? $series->disks($server, $from, $to, $interval) : null,
        ]);
    }

    public function schema(JsonSchema $schema): array
    {
        return [
            'server_id' => $schema->integer()->required()->description('The id of the server (see list-servers).'),
            'from' => $schema->string()->format('date-time')->description('Start of the range (ISO 8601). 24 hours before "to" by default.'),
            'to' => $schema->string()->format('date-time')->description('End of the range (ISO 8601). Now by default.'),
            'interval' => $schema->integer()->enum(MetricSeries::INTERVALS)->description('Seconds per row. Picked from the length of the range when omitted.'),
            'include_disks' => $schema->boolean()->description('Also return the disk usage per mount point.'),
        ];
    }
}
