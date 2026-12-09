import { queryParams, type RouteQueryOptions, type RouteDefinition, type RouteFormDefinition, applyUrlDefaults } from './../../../wayfinder'
/**
* @see \App\Http\Controllers\Settings\McpController::activity
* @see app/Http/Controllers/Settings/McpController.php:104
* @route '/app/settings/mcp/connections/{client}/activity'
*/
export const activity = (args: { client: string | number } | [client: string | number ] | string | number, options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: activity.url(args, options),
    method: 'get',
})

activity.definition = {
    methods: ["get","head"],
    url: '/app/settings/mcp/connections/{client}/activity',
} satisfies RouteDefinition<["get","head"]>

/**
* @see \App\Http\Controllers\Settings\McpController::activity
* @see app/Http/Controllers/Settings/McpController.php:104
* @route '/app/settings/mcp/connections/{client}/activity'
*/
activity.url = (args: { client: string | number } | [client: string | number ] | string | number, options?: RouteQueryOptions) => {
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

    return activity.definition.url
            .replace('{client}', parsedArgs.client.toString())
            .replace(/\/+$/, '') + queryParams(options)
}

/**
* @see \App\Http\Controllers\Settings\McpController::activity
* @see app/Http/Controllers/Settings/McpController.php:104
* @route '/app/settings/mcp/connections/{client}/activity'
*/
activity.get = (args: { client: string | number } | [client: string | number ] | string | number, options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: activity.url(args, options),
    method: 'get',
})

/**
* @see \App\Http\Controllers\Settings\McpController::activity
* @see app/Http/Controllers/Settings/McpController.php:104
* @route '/app/settings/mcp/connections/{client}/activity'
*/
activity.head = (args: { client: string | number } | [client: string | number ] | string | number, options?: RouteQueryOptions): RouteDefinition<'head'> => ({
    url: activity.url(args, options),
    method: 'head',
})

/**
* @see \App\Http\Controllers\Settings\McpController::activity
* @see app/Http/Controllers/Settings/McpController.php:104
* @route '/app/settings/mcp/connections/{client}/activity'
*/
const activityForm = (args: { client: string | number } | [client: string | number ] | string | number, options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: activity.url(args, options),
    method: 'get',
})

/**
* @see \App\Http\Controllers\Settings\McpController::activity
* @see app/Http/Controllers/Settings/McpController.php:104
* @route '/app/settings/mcp/connections/{client}/activity'
*/
activityForm.get = (args: { client: string | number } | [client: string | number ] | string | number, options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: activity.url(args, options),
    method: 'get',
})

/**
* @see \App\Http\Controllers\Settings\McpController::activity
* @see app/Http/Controllers/Settings/McpController.php:104
* @route '/app/settings/mcp/connections/{client}/activity'
*/
activityForm.head = (args: { client: string | number } | [client: string | number ] | string | number, options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: activity.url(args, {
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'HEAD',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'get',
})

activity.form = activityForm

/**
* @see \App\Http\Controllers\Settings\McpController::destroy
* @see app/Http/Controllers/Settings/McpController.php:83
* @route '/app/settings/mcp/connections/{client}'
*/
export const destroy = (args: { client: string | number } | [client: string | number ] | string | number, options?: RouteQueryOptions): RouteDefinition<'delete'> => ({
    url: destroy.url(args, options),
    method: 'delete',
})

destroy.definition = {
    methods: ["delete"],
    url: '/app/settings/mcp/connections/{client}',
} satisfies RouteDefinition<["delete"]>

/**
* @see \App\Http\Controllers\Settings\McpController::destroy
* @see app/Http/Controllers/Settings/McpController.php:83
* @route '/app/settings/mcp/connections/{client}'
*/
destroy.url = (args: { client: string | number } | [client: string | number ] | string | number, options?: RouteQueryOptions) => {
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

    return destroy.definition.url
            .replace('{client}', parsedArgs.client.toString())
            .replace(/\/+$/, '') + queryParams(options)
}

/**
* @see \App\Http\Controllers\Settings\McpController::destroy
* @see app/Http/Controllers/Settings/McpController.php:83
* @route '/app/settings/mcp/connections/{client}'
*/
destroy.delete = (args: { client: string | number } | [client: string | number ] | string | number, options?: RouteQueryOptions): RouteDefinition<'delete'> => ({
    url: destroy.url(args, options),
    method: 'delete',
})

/**
* @see \App\Http\Controllers\Settings\McpController::destroy
* @see app/Http/Controllers/Settings/McpController.php:83
* @route '/app/settings/mcp/connections/{client}'
*/
const destroyForm = (args: { client: string | number } | [client: string | number ] | string | number, options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: destroy.url(args, {
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'DELETE',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'post',
})

/**
* @see \App\Http\Controllers\Settings\McpController::destroy
* @see app/Http/Controllers/Settings/McpController.php:83
* @route '/app/settings/mcp/connections/{client}'
*/
destroyForm.delete = (args: { client: string | number } | [client: string | number ] | string | number, options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: destroy.url(args, {
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'DELETE',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'post',
})

destroy.form = destroyForm

const connections = {
    activity: Object.assign(activity, activity),
    destroy: Object.assign(destroy, destroy),
}

export default connections