import { queryParams, type RouteQueryOptions, type RouteDefinition, type RouteFormDefinition, applyUrlDefaults } from './../../wayfinder'
import keys from './keys'
import key from './key'
/**
* @see \App\Http\Controllers\RedisController::index
* @see app/Http/Controllers/RedisController.php:18
* @route '/app/redis'
*/
export const index = (options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: index.url(options),
    method: 'get',
})

index.definition = {
    methods: ["get","head"],
    url: '/app/redis',
} satisfies RouteDefinition<["get","head"]>

/**
* @see \App\Http\Controllers\RedisController::index
* @see app/Http/Controllers/RedisController.php:18
* @route '/app/redis'
*/
index.url = (options?: RouteQueryOptions) => {
    return index.definition.url + queryParams(options)
}

/**
* @see \App\Http\Controllers\RedisController::index
* @see app/Http/Controllers/RedisController.php:18
* @route '/app/redis'
*/
index.get = (options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: index.url(options),
    method: 'get',
})

/**
* @see \App\Http\Controllers\RedisController::index
* @see app/Http/Controllers/RedisController.php:18
* @route '/app/redis'
*/
index.head = (options?: RouteQueryOptions): RouteDefinition<'head'> => ({
    url: index.url(options),
    method: 'head',
})

/**
* @see \App\Http\Controllers\RedisController::index
* @see app/Http/Controllers/RedisController.php:18
* @route '/app/redis'
*/
const indexForm = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: index.url(options),
    method: 'get',
})

/**
* @see \App\Http\Controllers\RedisController::index
* @see app/Http/Controllers/RedisController.php:18
* @route '/app/redis'
*/
indexForm.get = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: index.url(options),
    method: 'get',
})

/**
* @see \App\Http\Controllers\RedisController::index
* @see app/Http/Controllers/RedisController.php:18
* @route '/app/redis'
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
* @see \App\Http\Controllers\RedisKeyController::show
* @see app/Http/Controllers/RedisKeyController.php:24
* @route '/app/redis/{server}'
*/
export const show = (args: { server: string | number | { id: string | number } } | [server: string | number | { id: string | number } ] | string | number | { id: string | number }, options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: show.url(args, options),
    method: 'get',
})

show.definition = {
    methods: ["get","head"],
    url: '/app/redis/{server}',
} satisfies RouteDefinition<["get","head"]>

/**
* @see \App\Http\Controllers\RedisKeyController::show
* @see app/Http/Controllers/RedisKeyController.php:24
* @route '/app/redis/{server}'
*/
show.url = (args: { server: string | number | { id: string | number } } | [server: string | number | { id: string | number } ] | string | number | { id: string | number }, options?: RouteQueryOptions) => {
    if (typeof args === 'string' || typeof args === 'number') {
        args = { server: args }
    }

    if (typeof args === 'object' && !Array.isArray(args) && 'id' in args) {
        args = { server: args.id }
    }

    if (Array.isArray(args)) {
        args = {
            server: args[0],
        }
    }

    args = applyUrlDefaults(args)

    const parsedArgs = {
        server: typeof args.server === 'object'
        ? args.server.id
        : args.server,
    }

    return show.definition.url
            .replace('{server}', parsedArgs.server.toString())
            .replace(/\/+$/, '') + queryParams(options)
}

/**
* @see \App\Http\Controllers\RedisKeyController::show
* @see app/Http/Controllers/RedisKeyController.php:24
* @route '/app/redis/{server}'
*/
show.get = (args: { server: string | number | { id: string | number } } | [server: string | number | { id: string | number } ] | string | number | { id: string | number }, options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: show.url(args, options),
    method: 'get',
})

/**
* @see \App\Http\Controllers\RedisKeyController::show
* @see app/Http/Controllers/RedisKeyController.php:24
* @route '/app/redis/{server}'
*/
show.head = (args: { server: string | number | { id: string | number } } | [server: string | number | { id: string | number } ] | string | number | { id: string | number }, options?: RouteQueryOptions): RouteDefinition<'head'> => ({
    url: show.url(args, options),
    method: 'head',
})

/**
* @see \App\Http\Controllers\RedisKeyController::show
* @see app/Http/Controllers/RedisKeyController.php:24
* @route '/app/redis/{server}'
*/
const showForm = (args: { server: string | number | { id: string | number } } | [server: string | number | { id: string | number } ] | string | number | { id: string | number }, options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: show.url(args, options),
    method: 'get',
})

/**
* @see \App\Http\Controllers\RedisKeyController::show
* @see app/Http/Controllers/RedisKeyController.php:24
* @route '/app/redis/{server}'
*/
showForm.get = (args: { server: string | number | { id: string | number } } | [server: string | number | { id: string | number } ] | string | number | { id: string | number }, options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: show.url(args, options),
    method: 'get',
})

/**
* @see \App\Http\Controllers\RedisKeyController::show
* @see app/Http/Controllers/RedisKeyController.php:24
* @route '/app/redis/{server}'
*/
showForm.head = (args: { server: string | number | { id: string | number } } | [server: string | number | { id: string | number } ] | string | number | { id: string | number }, options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: show.url(args, {
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'HEAD',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'get',
})

show.form = showForm

const redis = {
    index: Object.assign(index, index),
    show: Object.assign(show, show),
    keys: Object.assign(keys, keys),
    key: Object.assign(key, key),
}

export default redis