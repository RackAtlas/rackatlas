import { queryParams, type RouteQueryOptions, type RouteDefinition, type RouteFormDefinition, applyUrlDefaults } from './../../../wayfinder'
/**
* @see \App\Http\Controllers\RedisKeyController::show
* @see app/Http/Controllers/RedisKeyController.php:82
* @route '/app/redis/{server}/key'
*/
export const show = (args: { server: string | number | { id: string | number } } | [server: string | number | { id: string | number } ] | string | number | { id: string | number }, options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: show.url(args, options),
    method: 'get',
})

show.definition = {
    methods: ["get","head"],
    url: '/app/redis/{server}/key',
} satisfies RouteDefinition<["get","head"]>

/**
* @see \App\Http\Controllers\RedisKeyController::show
* @see app/Http/Controllers/RedisKeyController.php:82
* @route '/app/redis/{server}/key'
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
* @see app/Http/Controllers/RedisKeyController.php:82
* @route '/app/redis/{server}/key'
*/
show.get = (args: { server: string | number | { id: string | number } } | [server: string | number | { id: string | number } ] | string | number | { id: string | number }, options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: show.url(args, options),
    method: 'get',
})

/**
* @see \App\Http\Controllers\RedisKeyController::show
* @see app/Http/Controllers/RedisKeyController.php:82
* @route '/app/redis/{server}/key'
*/
show.head = (args: { server: string | number | { id: string | number } } | [server: string | number | { id: string | number } ] | string | number | { id: string | number }, options?: RouteQueryOptions): RouteDefinition<'head'> => ({
    url: show.url(args, options),
    method: 'head',
})

/**
* @see \App\Http\Controllers\RedisKeyController::show
* @see app/Http/Controllers/RedisKeyController.php:82
* @route '/app/redis/{server}/key'
*/
const showForm = (args: { server: string | number | { id: string | number } } | [server: string | number | { id: string | number } ] | string | number | { id: string | number }, options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: show.url(args, options),
    method: 'get',
})

/**
* @see \App\Http\Controllers\RedisKeyController::show
* @see app/Http/Controllers/RedisKeyController.php:82
* @route '/app/redis/{server}/key'
*/
showForm.get = (args: { server: string | number | { id: string | number } } | [server: string | number | { id: string | number } ] | string | number | { id: string | number }, options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: show.url(args, options),
    method: 'get',
})

/**
* @see \App\Http\Controllers\RedisKeyController::show
* @see app/Http/Controllers/RedisKeyController.php:82
* @route '/app/redis/{server}/key'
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

/**
* @see \App\Http\Controllers\RedisKeyController::rename
* @see app/Http/Controllers/RedisKeyController.php:169
* @route '/app/redis/{server}/key/rename'
*/
export const rename = (args: { server: string | number | { id: string | number } } | [server: string | number | { id: string | number } ] | string | number | { id: string | number }, options?: RouteQueryOptions): RouteDefinition<'post'> => ({
    url: rename.url(args, options),
    method: 'post',
})

rename.definition = {
    methods: ["post"],
    url: '/app/redis/{server}/key/rename',
} satisfies RouteDefinition<["post"]>

/**
* @see \App\Http\Controllers\RedisKeyController::rename
* @see app/Http/Controllers/RedisKeyController.php:169
* @route '/app/redis/{server}/key/rename'
*/
rename.url = (args: { server: string | number | { id: string | number } } | [server: string | number | { id: string | number } ] | string | number | { id: string | number }, options?: RouteQueryOptions) => {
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

    return rename.definition.url
            .replace('{server}', parsedArgs.server.toString())
            .replace(/\/+$/, '') + queryParams(options)
}

/**
* @see \App\Http\Controllers\RedisKeyController::rename
* @see app/Http/Controllers/RedisKeyController.php:169
* @route '/app/redis/{server}/key/rename'
*/
rename.post = (args: { server: string | number | { id: string | number } } | [server: string | number | { id: string | number } ] | string | number | { id: string | number }, options?: RouteQueryOptions): RouteDefinition<'post'> => ({
    url: rename.url(args, options),
    method: 'post',
})

/**
* @see \App\Http\Controllers\RedisKeyController::rename
* @see app/Http/Controllers/RedisKeyController.php:169
* @route '/app/redis/{server}/key/rename'
*/
const renameForm = (args: { server: string | number | { id: string | number } } | [server: string | number | { id: string | number } ] | string | number | { id: string | number }, options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: rename.url(args, options),
    method: 'post',
})

/**
* @see \App\Http\Controllers\RedisKeyController::rename
* @see app/Http/Controllers/RedisKeyController.php:169
* @route '/app/redis/{server}/key/rename'
*/
renameForm.post = (args: { server: string | number | { id: string | number } } | [server: string | number | { id: string | number } ] | string | number | { id: string | number }, options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: rename.url(args, options),
    method: 'post',
})

rename.form = renameForm

/**
* @see \App\Http\Controllers\RedisKeyController::ttl
* @see app/Http/Controllers/RedisKeyController.php:190
* @route '/app/redis/{server}/key/ttl'
*/
export const ttl = (args: { server: string | number | { id: string | number } } | [server: string | number | { id: string | number } ] | string | number | { id: string | number }, options?: RouteQueryOptions): RouteDefinition<'put'> => ({
    url: ttl.url(args, options),
    method: 'put',
})

ttl.definition = {
    methods: ["put"],
    url: '/app/redis/{server}/key/ttl',
} satisfies RouteDefinition<["put"]>

/**
* @see \App\Http\Controllers\RedisKeyController::ttl
* @see app/Http/Controllers/RedisKeyController.php:190
* @route '/app/redis/{server}/key/ttl'
*/
ttl.url = (args: { server: string | number | { id: string | number } } | [server: string | number | { id: string | number } ] | string | number | { id: string | number }, options?: RouteQueryOptions) => {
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

    return ttl.definition.url
            .replace('{server}', parsedArgs.server.toString())
            .replace(/\/+$/, '') + queryParams(options)
}

/**
* @see \App\Http\Controllers\RedisKeyController::ttl
* @see app/Http/Controllers/RedisKeyController.php:190
* @route '/app/redis/{server}/key/ttl'
*/
ttl.put = (args: { server: string | number | { id: string | number } } | [server: string | number | { id: string | number } ] | string | number | { id: string | number }, options?: RouteQueryOptions): RouteDefinition<'put'> => ({
    url: ttl.url(args, options),
    method: 'put',
})

/**
* @see \App\Http\Controllers\RedisKeyController::ttl
* @see app/Http/Controllers/RedisKeyController.php:190
* @route '/app/redis/{server}/key/ttl'
*/
const ttlForm = (args: { server: string | number | { id: string | number } } | [server: string | number | { id: string | number } ] | string | number | { id: string | number }, options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: ttl.url(args, {
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'PUT',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'post',
})

/**
* @see \App\Http\Controllers\RedisKeyController::ttl
* @see app/Http/Controllers/RedisKeyController.php:190
* @route '/app/redis/{server}/key/ttl'
*/
ttlForm.put = (args: { server: string | number | { id: string | number } } | [server: string | number | { id: string | number } ] | string | number | { id: string | number }, options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: ttl.url(args, {
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'PUT',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'post',
})

ttl.form = ttlForm

/**
* @see \App\Http\Controllers\RedisKeyController::store
* @see app/Http/Controllers/RedisKeyController.php:102
* @route '/app/redis/{server}/key'
*/
export const store = (args: { server: string | number | { id: string | number } } | [server: string | number | { id: string | number } ] | string | number | { id: string | number }, options?: RouteQueryOptions): RouteDefinition<'post'> => ({
    url: store.url(args, options),
    method: 'post',
})

store.definition = {
    methods: ["post"],
    url: '/app/redis/{server}/key',
} satisfies RouteDefinition<["post"]>

/**
* @see \App\Http\Controllers\RedisKeyController::store
* @see app/Http/Controllers/RedisKeyController.php:102
* @route '/app/redis/{server}/key'
*/
store.url = (args: { server: string | number | { id: string | number } } | [server: string | number | { id: string | number } ] | string | number | { id: string | number }, options?: RouteQueryOptions) => {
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

    return store.definition.url
            .replace('{server}', parsedArgs.server.toString())
            .replace(/\/+$/, '') + queryParams(options)
}

/**
* @see \App\Http\Controllers\RedisKeyController::store
* @see app/Http/Controllers/RedisKeyController.php:102
* @route '/app/redis/{server}/key'
*/
store.post = (args: { server: string | number | { id: string | number } } | [server: string | number | { id: string | number } ] | string | number | { id: string | number }, options?: RouteQueryOptions): RouteDefinition<'post'> => ({
    url: store.url(args, options),
    method: 'post',
})

/**
* @see \App\Http\Controllers\RedisKeyController::store
* @see app/Http/Controllers/RedisKeyController.php:102
* @route '/app/redis/{server}/key'
*/
const storeForm = (args: { server: string | number | { id: string | number } } | [server: string | number | { id: string | number } ] | string | number | { id: string | number }, options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: store.url(args, options),
    method: 'post',
})

/**
* @see \App\Http\Controllers\RedisKeyController::store
* @see app/Http/Controllers/RedisKeyController.php:102
* @route '/app/redis/{server}/key'
*/
storeForm.post = (args: { server: string | number | { id: string | number } } | [server: string | number | { id: string | number } ] | string | number | { id: string | number }, options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: store.url(args, options),
    method: 'post',
})

store.form = storeForm

/**
* @see \App\Http\Controllers\RedisKeyController::update
* @see app/Http/Controllers/RedisKeyController.php:123
* @route '/app/redis/{server}/key'
*/
export const update = (args: { server: string | number | { id: string | number } } | [server: string | number | { id: string | number } ] | string | number | { id: string | number }, options?: RouteQueryOptions): RouteDefinition<'put'> => ({
    url: update.url(args, options),
    method: 'put',
})

update.definition = {
    methods: ["put"],
    url: '/app/redis/{server}/key',
} satisfies RouteDefinition<["put"]>

/**
* @see \App\Http\Controllers\RedisKeyController::update
* @see app/Http/Controllers/RedisKeyController.php:123
* @route '/app/redis/{server}/key'
*/
update.url = (args: { server: string | number | { id: string | number } } | [server: string | number | { id: string | number } ] | string | number | { id: string | number }, options?: RouteQueryOptions) => {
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

    return update.definition.url
            .replace('{server}', parsedArgs.server.toString())
            .replace(/\/+$/, '') + queryParams(options)
}

/**
* @see \App\Http\Controllers\RedisKeyController::update
* @see app/Http/Controllers/RedisKeyController.php:123
* @route '/app/redis/{server}/key'
*/
update.put = (args: { server: string | number | { id: string | number } } | [server: string | number | { id: string | number } ] | string | number | { id: string | number }, options?: RouteQueryOptions): RouteDefinition<'put'> => ({
    url: update.url(args, options),
    method: 'put',
})

/**
* @see \App\Http\Controllers\RedisKeyController::update
* @see app/Http/Controllers/RedisKeyController.php:123
* @route '/app/redis/{server}/key'
*/
const updateForm = (args: { server: string | number | { id: string | number } } | [server: string | number | { id: string | number } ] | string | number | { id: string | number }, options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: update.url(args, {
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'PUT',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'post',
})

/**
* @see \App\Http\Controllers\RedisKeyController::update
* @see app/Http/Controllers/RedisKeyController.php:123
* @route '/app/redis/{server}/key'
*/
updateForm.put = (args: { server: string | number | { id: string | number } } | [server: string | number | { id: string | number } ] | string | number | { id: string | number }, options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: update.url(args, {
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'PUT',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'post',
})

update.form = updateForm

/**
* @see \App\Http\Controllers\RedisKeyController::destroy
* @see app/Http/Controllers/RedisKeyController.php:141
* @route '/app/redis/{server}/key'
*/
export const destroy = (args: { server: string | number | { id: string | number } } | [server: string | number | { id: string | number } ] | string | number | { id: string | number }, options?: RouteQueryOptions): RouteDefinition<'delete'> => ({
    url: destroy.url(args, options),
    method: 'delete',
})

destroy.definition = {
    methods: ["delete"],
    url: '/app/redis/{server}/key',
} satisfies RouteDefinition<["delete"]>

/**
* @see \App\Http\Controllers\RedisKeyController::destroy
* @see app/Http/Controllers/RedisKeyController.php:141
* @route '/app/redis/{server}/key'
*/
destroy.url = (args: { server: string | number | { id: string | number } } | [server: string | number | { id: string | number } ] | string | number | { id: string | number }, options?: RouteQueryOptions) => {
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

    return destroy.definition.url
            .replace('{server}', parsedArgs.server.toString())
            .replace(/\/+$/, '') + queryParams(options)
}

/**
* @see \App\Http\Controllers\RedisKeyController::destroy
* @see app/Http/Controllers/RedisKeyController.php:141
* @route '/app/redis/{server}/key'
*/
destroy.delete = (args: { server: string | number | { id: string | number } } | [server: string | number | { id: string | number } ] | string | number | { id: string | number }, options?: RouteQueryOptions): RouteDefinition<'delete'> => ({
    url: destroy.url(args, options),
    method: 'delete',
})

/**
* @see \App\Http\Controllers\RedisKeyController::destroy
* @see app/Http/Controllers/RedisKeyController.php:141
* @route '/app/redis/{server}/key'
*/
const destroyForm = (args: { server: string | number | { id: string | number } } | [server: string | number | { id: string | number } ] | string | number | { id: string | number }, options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: destroy.url(args, {
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'DELETE',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'post',
})

/**
* @see \App\Http\Controllers\RedisKeyController::destroy
* @see app/Http/Controllers/RedisKeyController.php:141
* @route '/app/redis/{server}/key'
*/
destroyForm.delete = (args: { server: string | number | { id: string | number } } | [server: string | number | { id: string | number } ] | string | number | { id: string | number }, options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: destroy.url(args, {
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'DELETE',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'post',
})

destroy.form = destroyForm

const key = {
    show: Object.assign(show, show),
    rename: Object.assign(rename, rename),
    ttl: Object.assign(ttl, ttl),
    store: Object.assign(store, store),
    update: Object.assign(update, update),
    destroy: Object.assign(destroy, destroy),
}

export default key