<?php

return [

    /*
    | An external language model that explains alerts and log entries in a few sentences. It never decides
    | whether something is an alert. Any OpenAI-compatible API (OpenAI, OpenRouter, vLLM, LiteLLM, ...) or
    | Anthropic-compatible Messages API (Anthropic, a proxy in front of it) can be connected.
    */

    'enabled' => (bool) env('AI_ENABLED', false),

    // "openai" for the Chat Completions API, "anthropic" for the Messages API.
    'provider' => env('AI_PROVIDER', 'openai'),

    // Empty uses the official endpoint of the provider: https://api.openai.com/v1 or https://api.anthropic.com.
    // An OpenAI-compatible base URL ends with /v1, an Anthropic-compatible one does not.
    'base_url' => env('AI_BASE_URL'),

    'api_key' => env('AI_API_KEY'),

    'model' => env('AI_MODEL'),

    // Seconds to wait for one answer.
    'timeout' => (int) env('AI_TIMEOUT', 120),

    // The longest answer in tokens. Models that think before answering count the thinking into it too.
    'max_tokens' => (int) env('AI_MAX_TOKENS', 4096),

    // Empty leaves the default of the model; some models (e.g. newer OpenAI and Claude models) refuse other values.
    'temperature' => is_numeric(env('AI_TEMPERATURE')) ? (float) env('AI_TEMPERATURE') : null,

    'openai' => [
        // OpenAI's own newer models want "max_completion_tokens", most compatible servers "max_tokens".
        'token_parameter' => env('AI_OPENAI_TOKEN_PARAMETER', 'max_tokens'),
    ],

    'anthropic' => [
        'version' => env('AI_ANTHROPIC_VERSION', '2023-06-01'),
        // low, medium, high, ... sent as output_config.effort. Empty leaves the default of the model.
        'effort' => env('AI_ANTHROPIC_EFFORT'),
    ],

    // The language of the explanations.
    'language' => env('AI_LANGUAGE', 'Slovak'),

    // Also look at every new error and critical log entry of a watched server.
    'explain_logs' => (bool) env('AI_EXPLAIN_LOGS', true),

    // The queue the explanations run on, so a slow model never delays the collection of metrics.
    'queue' => env('AI_QUEUE', 'llm'),

];
