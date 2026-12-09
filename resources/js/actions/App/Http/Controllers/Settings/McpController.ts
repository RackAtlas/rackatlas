import { queryParams, type RouteQueryOptions, type RouteDefinition, type RouteFormDefinition, applyUrlDefaults } from './../../../../../wayfinder'
/**
* @see \App\Http\Controllers\Settings\McpController::index
* @see app/Http/Controllers/Settings/McpController.php:30
* @route '/app/settings/mcp'
*/
export const index = (options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: index.url(options),
    method: 'get',
})

index.definition = {
    methods: ["get","head"],
    url: '/app/settings/mcp',
} satisfies RouteDefinition<["get","head"]>

/**
* @see \App\Http\Controllers\Settings\McpController::index
* @see app/Http/Controllers/Settings/McpController.php:30
* @route '/app/settings/mcp'
*/
index.url = (options?: RouteQueryOptions) => {
    return index.definition.url + queryParams(options)
}

/**
* @see \App\Http\Controllers\Settings\McpController::index
* @see app/Http/Controllers/Settings/McpController.php:30
* @route '/app/settings/mcp'
*/
index.get = (options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: index.url(options),
    method: 'get',
})

/**
* @see \App\Http\Controllers\Settings\McpController::index
* @see app/Http/Controllers/Settings/McpController.php:30
* @route '/app/settings/mcp'
*/
index.head = (options?: RouteQueryOptions): RouteDefinition<'head'> => ({
    url: index.url(options),
    method: 'head',
})

/**
* @see \App\Http\Controllers\Settings\McpController::index
* @see app/Http/Controllers/Settings/McpController.php:30
* @route '/app/settings/mcp'
*/
const indexForm = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: index.url(options),
    method: 'get',
})

/**
* @see \App\Http\Controllers\Settings\McpController::index
* @see app/Http/Controllers/Settings/McpController.php:30
* @route '/app/settings/mcp'
*/
indexForm.get = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: index.url(options),
    method: 'get',
})

/**
* @see \App\Http\Controllers\Settings\McpController::index
* @see app/Http/Controllers/Settings/McpController.php:30
* @route '/app/settings/mcp'
*/
indexForm.head = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: index.url({
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'HEAD',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'get',
})

index.form = indexForm

/**
* @see \App\Http\Controllers\Settings\McpController::store
* @see app/Http/Controllers/Settings/McpController.php:65
* @route '/app/settings/mcp/tokens'
*/
export const store = (options?: RouteQueryOptions): RouteDefinition<'post'> => ({
    url: store.url(options),
    method: 'post',
})

store.definition = {
    methods: ["post"],
    url: '/app/settings/mcp/tokens',
} satisfies RouteDefinition<["post"]>

/**
* @see \App\Http\Controllers\Settings\McpController::store
* @see app/Http/Controllers/Settings/McpController.php:65
* @route '/app/settings/mcp/tokens'
*/
store.url = (options?: RouteQueryOptions) => {
    return store.definition.url + queryParams(options)
}

/**
* @see \App\Http\Controllers\Settings\McpController::store
* @see app/Http/Controllers/Settings/McpController.php:65
* @route '/app/settings/mcp/tokens'
*/
store.post = (options?: RouteQueryOptions): RouteDefinition<'post'> => ({
    url: store.url(options),
    method: 'post',
})

/**
* @see \App\Http\Controllers\Settings\McpController::store
* @see app/Http/Controllers/Settings/McpController.php:65
* @route '/app/settings/mcp/tokens'
*/
const storeForm = (options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: store.url(options),
    method: 'post',
})

/**
* @see \App\Http\Controllers\Settings\McpController::store
* @see app/Http/Controllers/Settings/McpController.php:65
* @route '/app/settings/mcp/tokens'
*/
storeForm.post = (options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: store.url(options),
    method: 'post',
})

store.form = storeForm

/**
* @see \App\Http\Controllers\Settings\McpController::tokenActivity
* @see app/Http/Controllers/Settings/McpController.php:114
* @route '/app/settings/mcp/tokens/{token}/activity'
*/
export const tokenActivity = (args: { token: string | number } | [token: string | number ] | string | number, options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: tokenActivity.url(args, options),
    method: 'get',
})

tokenActivity.definition = {
    methods: ["get","head"],
    url: '/app/settings/mcp/tokens/{token}/activity',
} satisfies RouteDefinition<["get","head"]>

/**
* @see \App\Http\Controllers\Settings\McpController::tokenActivity
* @see app/Http/Controllers/Settings/McpController.php:114
* @route '/app/settings/mcp/tokens/{token}/activity'
*/
tokenActivity.url = (args: { token: string | number } | [token: string | number ] | string | number, options?: RouteQueryOptions) => {
    if (typeof args === 'string' || typeof args === 'number') {
        args = { token: args }
    }

    if (Array.isArray(args)) {
        args = {
            token: args[0],
        }
    }

    args = applyUrlDefaults(args)

    const parsedArgs = {
        token: args.token,
    }

    return tokenActivity.definition.url
            .replace('{token}', parsedArgs.token.toString())
            .replace(/\/+$/, '') + queryParams(options)
}

/**
* @see \App\Http\Controllers\Settings\McpController::tokenActivity
* @see app/Http/Controllers/Settings/McpController.php:114
* @route '/app/settings/mcp/tokens/{token}/activity'
*/
tokenActivity.get = (args: { token: string | number } | [token: string | number ] | string | number, options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: tokenActivity.url(args, options),
    method: 'get',
})

/**
* @see \App\Http\Controllers\Settings\McpController::tokenActivity
* @see app/Http/Controllers/Settings/McpController.php:114
* @route '/app/settings/mcp/tokens/{token}/activity'
*/
tokenActivity.head = (args: { token: string | number } | [token: string | number ] | string | number, options?: RouteQueryOptions): RouteDefinition<'head'> => ({
    url: tokenActivity.url(args, options),
    method: 'head',
})

/**
* @see \App\Http\Controllers\Settings\McpController::tokenActivity
* @see app/Http/Controllers/Settings/McpController.php:114
* @route '/app/settings/mcp/tokens/{token}/activity'
*/
const tokenActivityForm = (args: { token: string | number } | [token: string | number ] | string | number, options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: tokenActivity.url(args, options),
    method: 'get',
})

/**
* @see \App\Http\Controllers\Settings\McpController::tokenActivity
* @see app/Http/Controllers/Settings/McpController.php:114
* @route '/app/settings/mcp/tokens/{token}/activity'
*/
tokenActivityForm.get = (args: { token: string | number } | [token: string | number ] | string | number, options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: tokenActivity.url(args, options),
    method: 'get',
})

/**
* @see \App\Http\Controllers\Settings\McpController::tokenActivity
* @see app/Http/Controllers/Settings/McpController.php:114
* @route '/app/settings/mcp/tokens/{token}/activity'
*/
tokenActivityForm.head = (args: { token: string | number } | [token: string | number ] | string | number, options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: tokenActivity.url(args, {
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'HEAD',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'get',
})

tokenActivity.form = tokenActivityForm

/**
* @see \App\Http\Controllers\Settings\McpController::destroyToken
* @see app/Http/Controllers/Settings/McpController.php:92
* @route '/app/settings/mcp/tokens/{token}'
*/
export const destroyToken = (args: { token: string | number } | [token: string | number ] | string | number, options?: RouteQueryOptions): RouteDefinition<'delete'> => ({
    url: destroyToken.url(args, options),
    method: 'delete',
})

destroyToken.definition = {
    methods: ["delete"],
    url: '/app/settings/mcp/tokens/{token}',
} satisfies RouteDefinition<["delete"]>

/**
* @see \App\Http\Controllers\Settings\McpController::destroyToken
* @see app/Http/Controllers/Settings/McpController.php:92
* @route '/app/settings/mcp/tokens/{token}'
*/
destroyToken.url = (args: { token: string | number } | [token: string | number ] | string | number, options?: RouteQueryOptions) => {
    if (typeof args === 'string' || typeof args === 'number') {
        args = { token: args }
    }

    if (Array.isArray(args)) {
        args = {
            token: args[0],
        }
    }

    args = applyUrlDefaults(args)

    const parsedArgs = {
        token: args.token,
    }

    return destroyToken.definition.url
            .replace('{token}', parsedArgs.token.toString())
            .replace(/\/+$/, '') + queryParams(options)
}

/**
* @see \App\Http\Controllers\Settings\McpController::destroyToken
* @see app/Http/Controllers/Settings/McpController.php:92
* @route '/app/settings/mcp/tokens/{token}'
*/
destroyToken.delete = (args: { token: string | number } | [token: string | number ] | string | number, options?: RouteQueryOptions): RouteDefinition<'delete'> => ({
    url: destroyToken.url(args, options),
    method: 'delete',
})

/**
* @see \App\Http\Controllers\Settings\McpController::destroyToken
* @see app/Http/Controllers/Settings/McpController.php:92
* @route '/app/settings/mcp/tokens/{token}'
*/
const destroyTokenForm = (args: { token: string | number } | [token: string | number ] | string | number, options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: destroyToken.url(args, {
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'DELETE',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'post',
})

/**
* @see \App\Http\Controllers\Settings\McpController::destroyToken
* @see app/Http/Controllers/Settings/McpController.php:92
* @route '/app/settings/mcp/tokens/{token}'
*/
destroyTokenForm.delete = (args: { token: string | number } | [token: string | number ] | string | number, options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: destroyToken.url(args, {
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'DELETE',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'post',
})

destroyToken.form = destroyTokenForm

/**
* @see \App\Http\Controllers\Settings\McpController::connectionActivity
* @see app/Http/Controllers/Settings/McpController.php:104
* @route '/app/settings/mcp/connections/{client}/activity'
*/
export const connectionActivity = (args: { client: string | number } | [client: string | number ] | string | number, options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: connectionActivity.url(args, options),
    method: 'get',
})

connectionActivity.definition = {
    methods: ["get","head"],
    url: '/app/settings/mcp/connections/{client}/activity',
} satisfies RouteDefinition<["get","head"]>

/**
* @see \App\Http\Controllers\Settings\McpController::connectionActivity
* @see app/Http/Controllers/Settings/McpController.php:104
* @route '/app/settings/mcp/connections/{client}/activity'
*/
connectionActivity.url = (args: { client: string | number } | [client: string | number ] | string | number, options?: RouteQueryOptions) => {
    if (typeof args === 'string' || typeof args === 'number') {
        args = { client: args }
    }

    if (Array.isArray(args)) {
        args = {
            client: args[0],
        }
    }

    args = applyUrlDefaults(args)

    const parsedArgs = {
        client: args.client,
    }

    return connectionActivity.definition.url
            .replace('{client}', parsedArgs.client.toString())
            .replace(/\/+$/, '') + queryParams(options)
}

/**
* @see \App\Http\Controllers\Settings\McpController::connectionActivity
* @see app/Http/Controllers/Settings/McpController.php:104
* @route '/app/settings/mcp/connections/{client}/activity'
*/
connectionActivity.get = (args: { client: string | number } | [client: string | number ] | string | number, options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: connectionActivity.url(args, options),
    method: 'get',
})

/**
* @see \App\Http\Controllers\Settings\McpController::connectionActivity
* @see app/Http/Controllers/Settings/McpController.php:104
* @route '/app/settings/mcp/connections/{client}/activity'
*/
connectionActivity.head = (args: { client: string | number } | [client: string | number ] | string | number, options?: RouteQueryOptions): RouteDefinition<'head'> => ({
    url: connectionActivity.url(args, options),
    method: 'head',
})

/**
* @see \App\Http\Controllers\Settings\McpController::connectionActivity
* @see app/Http/Controllers/Settings/McpController.php:104
* @route '/app/settings/mcp/connections/{client}/activity'
*/
const connectionActivityForm = (args: { client: string | number } | [client: string | number ] | string | number, options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: connectionActivity.url(args, options),
    method: 'get',
})

/**
* @see \App\Http\Controllers\Settings\McpController::connectionActivity
* @see app/Http/Controllers/Settings/McpController.php:104
* @route '/app/settings/mcp/connections/{client}/activity'
*/
connectionActivityForm.get = (args: { client: string | number } | [client: string | number ] | string | number, options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: connectionActivity.url(args, options),
    method: 'get',
})

/**
* @see \App\Http\Controllers\Settings\McpController::connectionActivity
* @see app/Http/Controllers/Settings/McpController.php:104
* @route '/app/settings/mcp/connections/{client}/activity'
*/
connectionActivityForm.head = (args: { client: string | number } | [client: string | number ] | string | number, options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: connectionActivity.url(args, {
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'HEAD',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'get',
})

connectionActivity.form = connectionActivityForm

/**
* @see \App\Http\Controllers\Settings\McpController::destroyConnection
* @see app/Http/Controllers/Settings/McpController.php:83
* @route '/app/settings/mcp/connections/{client}'
*/
export const destroyConnection = (args: { client: string | number } | [client: string | number ] | string | number, options?: RouteQueryOptions): RouteDefinition<'delete'> => ({
    url: destroyConnection.url(args, options),
    method: 'delete',
})

destroyConnection.definition = {
    methods: ["delete"],
    url: '/app/settings/mcp/connections/{client}',
} satisfies RouteDefinition<["delete"]>

/**
* @see \App\Http\Controllers\Settings\McpController::destroyConnection
* @see app/Http/Controllers/Settings/McpController.php:83
* @route '/app/settings/mcp/connections/{client}'
*/
destroyConnection.url = (args: { client: string | number } | [client: string | number ] | string | number, options?: RouteQueryOptions) => {
    if (typeof args === 'string' || typeof args === 'number') {
        args = { client: args }
    }

    if (Array.isArray(args)) {
        args = {
            client: args[0],
        }
    }

    args = applyUrlDefaults(args)

    const parsedArgs = {
        client: args.client,
    }

    return destroyConnection.definition.url
            .replace('{client}', parsedArgs.client.toString())
            .replace(/\/+$/, '') + queryParams(options)
}

/**
* @see \App\Http\Controllers\Settings\McpController::destroyConnection
* @see app/Http/Controllers/Settings/McpController.php:83
* @route '/app/settings/mcp/connections/{client}'
*/
destroyConnection.delete = (args: { client: string | number } | [client: string | number ] | string | number, options?: RouteQueryOptions): RouteDefinition<'delete'> => ({
    url: destroyConnection.url(args, options),
    method: 'delete',
})

/**
* @see \App\Http\Controllers\Settings\McpController::destroyConnection
* @see app/Http/Controllers/Settings/McpController.php:83
* @route '/app/settings/mcp/connections/{client}'
*/
const destroyConnectionForm = (args: { client: string | number } | [client: string | number ] | string | number, options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: destroyConnection.url(args, {
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'DELETE',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'post',
})

/**
* @see \App\Http\Controllers\Settings\McpController::destroyConnection
* @see app/Http/Controllers/Settings/McpController.php:83
* @route '/app/settings/mcp/connections/{client}'
*/
destroyConnectionForm.delete = (args: { client: string | number } | [client: string | number ] | string | number, options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: destroyConnection.url(args, {
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'DELETE',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'post',
})

destroyConnection.form = destroyConnectionForm

const McpController = { index, store, tokenActivity, destroyToken, connectionActivity, destroyConnection }

export default McpController