<?php

namespace App\Console\Commands;

use App\Services\Ai\AiClient;
use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;
use Throwable;

#[Signature('ai:test {--ask=Reply with one word: OK. : The question sent to the model}')]
#[Description('Send one question to the configured AI model that explains alerts and log entries')]
class AiTestCommand extends Command
{
    public function handle(AiClient $ai): int
    {
        if (! $ai->enabled()) {
            $this->warn('The AI model is switched off, so alerts get no explanation. Set AI_ENABLED=true and AI_MODEL in .env.');

            return self::FAILURE;
        }

        $this->info('Asking '.config('ai.provider').' model '.$ai->model().'...');
        $started = microtime(true);

        try {
            $this->line($ai->complete('Answer briefly.', (string) $this->option('ask')));
        } catch (Throwable $e) {
            $this->error($e->getMessage());

            return self::FAILURE;
        }

        $this->comment(round(microtime(true) - $started, 1).' s');

        return self::SUCCESS;
    }
}
