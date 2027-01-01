import { queryParams, type RouteQueryOptions, type RouteDefinition, type RouteFormDefinition, applyUrlDefaults } from './../../../../wayfinder'
/**
* @see \App\Http\Controllers\RedisKeyController::page
* @see app/Http/Controllers/RedisKeyController.php:24
* @route '/app/redis/{server}'
*/
export const page = (args: { server: string | number | { id: string | number } } | [server: string | number | { id: string | number } ] | string | number | { id: string | number }, options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: page.url(args, options),
    method: 'get',
})

page.definition = {
    methods: ["get","head"],
    url: '/app/redis/{server}',
} satisfies RouteDefinition<["get","head"]>

/**
* @see \App\Http\Controllers\RedisKeyController::page
* @see app/Http/Controllers/RedisKeyController.php:24
* @route '/app/redis/{server}'
*/
page.url = (args: { server: string | number | { id: string | number } } | [server: string | number | { id: string | number } ] | string | number | { id: string | number }, options?: RouteQueryOptions) => {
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

    return page.definition.url
            .replace('{server}', parsedArgs.server.toString())
            .replace(/\/+$/, '') + queryParams(options)
}

/**
* @see \App\Http\Controllers\RedisKeyController::page
* @see app/Http/Controllers/RedisKeyController.php:24
* @route '/app/redis/{server}'
*/
page.get = (args: { server: string | number | { id: string | number } } | [server: string | number | { id: string | number } ] | string | number | { id: string | number }, options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: page.url(args, options),
    method: 'get',
})

/**
* @see \App\Http\Controllers\RedisKeyController::page
* @see app/Http/Controllers/RedisKeyController.php:24
* @route '/app/redis/{server}'
*/
page.head = (args: { server: string | number | { id: string | number } } | [server: string | number | { id: string | number } ] | string | number | { id: string | number }, options?: RouteQueryOptions): RouteDefinition<'head'> => ({
    url: page.url(args, options),
    method: 'head',
})

/**
* @see \App\Http\Controllers\RedisKeyController::page
* @see app/Http/Controllers/RedisKeyController.php:24
* @route '/app/redis/{server}'
*/
const pageForm = (args: { server: string | number | { id: string | number } } | [server: string | number | { id: string | number } ] | string | number | { id: string | number }, options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: page.url(args, options),
    method: 'get',
})

/**
* @see \App\Http\Controllers\RedisKeyController::page
* @see app/Http/Controllers/RedisKeyController.php:24
* @route '/app/redis/{server}'
*/
pageForm.get = (args: { server: string | number | { id: string | number } } | [server: string | number | { id: string | number } ] | string | number | { id: string | number }, options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: page.url(args, options),
    method: 'get',
})

/**
* @see \App\Http\Controllers\RedisKeyController::page
* @see app/Http/Controllers/RedisKeyController.php:24
* @route '/app/redis/{server}'
*/
pageForm.head = (args: { server: string | number | { id: string | number } } | [server: string | number | { id: string | number } ] | string | number | { id: string | number }, options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: page.url(args, {
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'HEAD',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'get',
})

page.form = pageForm

/**
* @see \App\Http\Controllers\RedisKeyController::index
* @see app/Http/Controllers/RedisKeyController.php:68
* @route '/app/redis/{server}/keys'
*/
export const index = (args: { server: string | number | { id: string | number } } | [server: string | number | { id: string | number } ] | string | number | { id: string | number }, options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: index.url(args, options),
    method: 'get',
})

index.definition = {
    methods: ["get","head"],
    url: '/app/redis/{server}/keys',
} satisfies RouteDefinition<["get","head"]>

/**
* @see \App\Http\Controllers\RedisKeyController::index
* @see app/Http/Controllers/RedisKeyController.php:68
* @route '/app/redis/{server}/keys'
*/
index.url = (args: { server: string | number | { id: string | number } } | [server: string | number | { id: string | number } ] | string | number | { id: string | number }, options?: RouteQueryOptions) => {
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

    return index.definition.url
            .replace('{server}', parsedArgs.server.toString())
            .replace(/\/+$/, '') + queryParams(options)
}

/**
* @see \App\Http\Controllers\RedisKeyController::index
* @see app/Http/Controllers/RedisKeyController.php:68
* @route '/app/redis/{server}/keys'
*/
index.get = (args: { server: string | number | { id: string | number } } | [server: string | number | { id: string | number } ] | string | number | { id: string | number }, options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: index.url(args, options),
    method: 'get',
})

/**
* @see \App\Http\Controllers\RedisKeyController::index
* @see app/Http/Controllers/RedisKeyController.php:68
* @route '/app/redis/{server}/keys'
*/
index.head = (args: { server: string | number | { id: string | number } } | [server: string | number | { id: string | number } ] | string | number | { id: string | number }, options?: RouteQueryOptions): RouteDefinition<'head'> => ({
    url: index.url(args, options),
    method: 'head',
})

/**
* @see \App\Http\Controllers\RedisKeyController::index
* @see app/Http/Controllers/RedisKeyController.php:68
* @route '/app/redis/{server}/keys'
*/
const indexForm = (args: { server: string | number | { id: string | number } } | [server: string | number | { id: string | number } ] | string | number | { id: string | number }, options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: index.url(args, options),
    method: 'get',
})

/**
* @see \App\Http\Controllers\RedisKeyController::index
* @see app/Http/Controllers/RedisKeyController.php:68
* @route '/app/redis/{server}/keys'
*/
indexForm.get = (args: { server: string | number | { id: string | number } } | [server: string | number | { id: string | number } ] | string | number | { id: string | number }, options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: index.url(args, options),
    method: 'get',
})

/**
* @see \App\Http\Controllers\RedisKeyController::index
* @see app/Http/Controllers/RedisKeyController.php:68
* @route '/app/redis/{server}/keys'
*/
indexForm.head = (args: { server: string | number | { id: string | number } } | [server: string | number | { id: string | number } ] | string | number | { id: string | number }, options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: index.url(args, {
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'HEAD',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'get',
})

index.form = indexForm

/**
* @see \App\Http\Controllers\RedisKeyController::destroyMany
* @see app/Http/Controllers/RedisKeyController.php:153
* @route '/app/redis/{server}/keys/delete'
*/
export const destroyMany = (args: { server: string | number | { id: string | number } } | [server: string | number | { id: string | number } ] | string | number | { id: string | number }, options?: RouteQueryOptions): RouteDefinition<'post'> => ({
    url: destroyMany.url(args, options),
    method: 'post',
})

destroyMany.definition = {
    methods: ["post"],
    url: '/app/redis/{server}/keys/delete',
} satisfies RouteDefinition<["post"]>

/**
* @see \App\Http\Controllers\RedisKeyController::destroyMany
* @see app/Http/Controllers/RedisKeyController.php:153
* @route '/app/redis/{server}/keys/delete'
*/
destroyMany.url = (args: { server: string | number | { id: string | number } } | [server: string | number | { id: string | number } ] | string | number | { id: string | number }, options?: RouteQueryOptions) => {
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

    return destroyMany.definition.url
            .replace('{server}', parsedArgs.server.toString())
            .replace(/\/+$/, '') + queryParams(options)
}

/**
* @see \App\Http\Controllers\RedisKeyController::destroyMany
* @see app/Http/Controllers/RedisKeyController.php:153
* @route '/app/redis/{server}/keys/delete'
*/
destroyMany.post = (args: { server: string | number | { id: string | number } } | [server: string | number | { id: string | number } ] | string | number | { id: string | number }, options?: RouteQueryOptions): RouteDefinition<'post'> => ({
    url: destroyMany.url(args, options),
    method: 'post',
})

/**
* @see \App\Http\Controllers\RedisKeyController::destroyMany
* @see app/Http/Controllers/RedisKeyController.php:153
* @route '/app/redis/{server}/keys/delete'
*/
const destroyManyForm = (args: { server: string | number | { id: string | number } } | [server: string | number | { id: string | number } ] | string | number | { id: string | number }, options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: destroyMany.url(args, options),
    method: 'post',
})

/**
* @see \App\Http\Controllers\RedisKeyController::destroyMany
* @see app/Http/Controllers/RedisKeyController.php:153
* @route '/app/redis/{server}/keys/delete'
*/
destroyManyForm.post = (args: { server: string | number | { id: string | number } } | [server: string | number | { id: string | number } ] | string | number | { id: string | number }, options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: destroyMany.url(args, options),
    method: 'post',
})

destroyMany.form = destroyManyForm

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
* @see \App\Http\Controllers\RedisKeyController::expire
* @see app/Http/Controllers/RedisKeyController.php:190
* @route '/app/redis/{server}/key/ttl'
*/
export const expire = (args: { server: string | number | { id: string | number } } | [server: string | number | { id: string | number } ] | string | number | { id: string | number }, options?: RouteQueryOptions): RouteDefinition<'put'> => ({
    url: expire.url(args, options),
    method: 'put',
})

expire.definition = {
    methods: ["put"],
    url: '/app/redis/{server}/key/ttl',
} satisfies RouteDefinition<["put"]>

/**
* @see \App\Http\Controllers\RedisKeyController::expire
* @see app/Http/Controllers/RedisKeyController.php:190
* @route '/app/redis/{server}/key/ttl'
*/
expire.url = (args: { server: string | number | { id: string | number } } | [server: string | number | { id: string | number } ] | string | number | { id: string | number }, options?: RouteQueryOptions) => {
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

    return expire.definition.url
            .replace('{server}', parsedArgs.server.toString())
            .replace(/\/+$/, '') + queryParams(options)
}

/**
* @see \App\Http\Controllers\RedisKeyController::expire
* @see app/Http/Controllers/RedisKeyController.php:190
* @route '/app/redis/{server}/key/ttl'
*/
expire.put = (args: { server: string | number | { id: string | number } } | [server: string | number | { id: string | number } ] | string | number | { id: string | number }, options?: RouteQueryOptions): RouteDefinition<'put'> => ({
    url: expire.url(args, options),
    method: 'put',
})

/**
* @see \App\Http\Controllers\RedisKeyController::expire
* @see app/Http/Controllers/RedisKeyController.php:190
* @route '/app/redis/{server}/key/ttl'
*/
const expireForm = (args: { server: string | number | { id: string | number } } | [server: string | number | { id: string | number } ] | string | number | { id: string | number }, options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: expire.url(args, {
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'PUT',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'post',
})

/**
* @see \App\Http\Controllers\RedisKeyController::expire
* @see app/Http/Controllers/RedisKeyController.php:190
* @route '/app/redis/{server}/key/ttl'
*/
expireForm.put = (args: { server: string | number | { id: string | number } } | [server: string | number | { id: string | number } ] | string | number | { id: string | number }, options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: expire.url(args, {
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'PUT',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'post',
})

expire.form = expireForm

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

const RedisKeyController = { page, index, destroyMany, show, rename, expire, store, update, destroy }

export default RedisKeyController