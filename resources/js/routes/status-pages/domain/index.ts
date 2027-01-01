import { queryParams, type RouteQueryOptions, type RouteDefinition, type RouteFormDefinition, applyUrlDefaults } from './../../../wayfinder'
/**
* @see \App\Http\Controllers\StatusPageDomainController::update
* @see app/Http/Controllers/StatusPageDomainController.php:19
* @route '/app/status-pages/{statusPage}/domain'
*/
export const update = (args: { statusPage: string | number | { id: string | number } } | [statusPage: string | number | { id: string | number } ] | string | number | { id: string | number }, options?: RouteQueryOptions): RouteDefinition<'put'> => ({
    url: update.url(args, options),
    method: 'put',
})

update.definition = {
    methods: ["put"],
    url: '/app/status-pages/{statusPage}/domain',
} satisfies RouteDefinition<["put"]>

/**
* @see \App\Http\Controllers\StatusPageDomainController::update
* @see app/Http/Controllers/StatusPageDomainController.php:19
* @route '/app/status-pages/{statusPage}/domain'
*/
update.url = (args: { statusPage: string | number | { id: string | number } } | [statusPage: string | number | { id: string | number } ] | string | number | { id: string | number }, options?: RouteQueryOptions) => {
    if (typeof args === 'string' || typeof args === 'number') {
        args = { statusPage: args }
    }

    if (typeof args === 'object' && !Array.isArray(args) && 'id' in args) {
        args = { statusPage: args.id }
    }

    if (Array.isArray(args)) {
        args = {
            statusPage: args[0],
        }
    }

    args = applyUrlDefaults(args)

    const parsedArgs = {
        statusPage: typeof args.statusPage === 'object'
        ? args.statusPage.id
        : args.statusPage,
    }

    return update.definition.url
            .replace('{statusPage}', parsedArgs.statusPage.toString())
            .replace(/\/+$/, '') + queryParams(options)
}

/**
* @see \App\Http\Controllers\StatusPageDomainController::update
* @see app/Http/Controllers/StatusPageDomainController.php:19
* @route '/app/status-pages/{statusPage}/domain'
*/
update.put = (args: { statusPage: string | number | { id: string | number } } | [statusPage: string | number | { id: string | number } ] | string | number | { id: string | number }, options?: RouteQueryOptions): RouteDefinition<'put'> => ({
    url: update.url(args, options),
    method: 'put',
})

/**
* @see \App\Http\Controllers\StatusPageDomainController::update
* @see app/Http/Controllers/StatusPageDomainController.php:19
* @route '/app/status-pages/{statusPage}/domain'
*/
const updateForm = (args: { statusPage: string | number | { id: string | number } } | [statusPage: string | number | { id: string | number } ] | string | number | { id: string | number }, options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: update.url(args, {
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'PUT',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'post',
})

/**
* @see \App\Http\Controllers\StatusPageDomainController::update
* @see app/Http/Controllers/StatusPageDomainController.php:19
* @route '/app/status-pages/{statusPage}/domain'
*/
updateForm.put = (args: { statusPage: string | number | { id: string | number } } | [statusPage: string | number | { id: string | number } ] | string | number | { id: string | number }, options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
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
* @see \App\Http\Controllers\StatusPageDomainController::verify
* @see app/Http/Controllers/StatusPageDomainController.php:52
* @route '/app/status-pages/{statusPage}/domain/verify'
*/
export const verify = (args: { statusPage: string | number | { id: string | number } } | [statusPage: string | number | { id: string | number } ] | string | number | { id: string | number }, options?: RouteQueryOptions): RouteDefinition<'post'> => ({
    url: verify.url(args, options),
    method: 'post',
})

verify.definition = {
    methods: ["post"],
    url: '/app/status-pages/{statusPage}/domain/verify',
} satisfies RouteDefinition<["post"]>

/**
* @see \App\Http\Controllers\StatusPageDomainController::verify
* @see app/Http/Controllers/StatusPageDomainController.php:52
* @route '/app/status-pages/{statusPage}/domain/verify'
*/
verify.url = (args: { statusPage: string | number | { id: string | number } } | [statusPage: string | number | { id: string | number } ] | string | number | { id: string | number }, options?: RouteQueryOptions) => {
    if (typeof args === 'string' || typeof args === 'number') {
        args = { statusPage: args }
    }

    if (typeof args === 'object' && !Array.isArray(args) && 'id' in args) {
        args = { statusPage: args.id }
    }

    if (Array.isArray(args)) {
        args = {
            statusPage: args[0],
        }
    }

    args = applyUrlDefaults(args)

    const parsedArgs = {
        statusPage: typeof args.statusPage === 'object'
        ? args.statusPage.id
        : args.statusPage,
    }

    return verify.definition.url
            .replace('{statusPage}', parsedArgs.statusPage.toString())
            .replace(/\/+$/, '') + queryParams(options)
}

/**
* @see \App\Http\Controllers\StatusPageDomainController::verify
* @see app/Http/Controllers/StatusPageDomainController.php:52
* @route '/app/status-pages/{statusPage}/domain/verify'
*/
verify.post = (args: { statusPage: string | number | { id: string | number } } | [statusPage: string | number | { id: string | number } ] | string | number | { id: string | number }, options?: RouteQueryOptions): RouteDefinition<'post'> => ({
    url: verify.url(args, options),
    method: 'post',
})

/**
* @see \App\Http\Controllers\StatusPageDomainController::verify
* @see app/Http/Controllers/StatusPageDomainController.php:52
* @route '/app/status-pages/{statusPage}/domain/verify'
*/
const verifyForm = (args: { statusPage: string | number | { id: string | number } } | [statusPage: string | number | { id: string | number } ] | string | number | { id: string | number }, options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: verify.url(args, options),
    method: 'post',
})

/**
* @see \App\Http\Controllers\StatusPageDomainController::verify
* @see app/Http/Controllers/StatusPageDomainController.php:52
* @route '/app/status-pages/{statusPage}/domain/verify'
*/
verifyForm.post = (args: { statusPage: string | number | { id: string | number } } | [statusPage: string | number | { id: string | number } ] | string | number | { id: string | number }, options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: verify.url(args, options),
    method: 'post',
})

verify.form = verifyForm

const domain = {
    update: Object.assign(update, update),
    verify: Object.assign(verify, verify),
}

export default domain