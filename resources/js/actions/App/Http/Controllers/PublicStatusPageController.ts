import { queryParams, type RouteQueryOptions, type RouteDefinition, type RouteFormDefinition, applyUrlDefaults } from './../../../../wayfinder'
/**
* @see \App\Http\Controllers\PublicStatusPageController::__invoke
* @see app/Http/Controllers/PublicStatusPageController.php:15
* @route '/status/{slug}'
*/
const PublicStatusPageController = (args: { slug: string | number } | [slug: string | number ] | string | number, options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: PublicStatusPageController.url(args, options),
    method: 'get',
})

PublicStatusPageController.definition = {
    methods: ["get","head"],
    url: '/status/{slug}',
} satisfies RouteDefinition<["get","head"]>

/**
* @see \App\Http\Controllers\PublicStatusPageController::__invoke
* @see app/Http/Controllers/PublicStatusPageController.php:15
* @route '/status/{slug}'
*/
PublicStatusPageController.url = (args: { slug: string | number } | [slug: string | number ] | string | number, options?: RouteQueryOptions) => {
    if (typeof args === 'string' || typeof args === 'number') {
        args = { slug: args }
    }

    if (Array.isArray(args)) {
        args = {
            slug: args[0],
        }
    }

    args = applyUrlDefaults(args)

    const parsedArgs = {
        slug: args.slug,
    }

    return PublicStatusPageController.definition.url
            .replace('{slug}', parsedArgs.slug.toString())
            .replace(/\/+$/, '') + queryParams(options)
}

/**
* @see \App\Http\Controllers\PublicStatusPageController::__invoke
* @see app/Http/Controllers/PublicStatusPageController.php:15
* @route '/status/{slug}'
*/
PublicStatusPageController.get = (args: { slug: string | number } | [slug: string | number ] | string | number, options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: PublicStatusPageController.url(args, options),
    method: 'get',
})

/**
* @see \App\Http\Controllers\PublicStatusPageController::__invoke
* @see app/Http/Controllers/PublicStatusPageController.php:15
* @route '/status/{slug}'
*/
PublicStatusPageController.head = (args: { slug: string | number } | [slug: string | number ] | string | number, options?: RouteQueryOptions): RouteDefinition<'head'> => ({
    url: PublicStatusPageController.url(args, options),
    method: 'head',
})

/**
* @see \App\Http\Controllers\PublicStatusPageController::__invoke
* @see app/Http/Controllers/PublicStatusPageController.php:15
* @route '/status/{slug}'
*/
const PublicStatusPageControllerForm = (args: { slug: string | number } | [slug: string | number ] | string | number, options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: PublicStatusPageController.url(args, options),
    method: 'get',
})

/**
* @see \App\Http\Controllers\PublicStatusPageController::__invoke
* @see app/Http/Controllers/PublicStatusPageController.php:15
* @route '/status/{slug}'
*/
PublicStatusPageControllerForm.get = (args: { slug: string | number } | [slug: string | number ] | string | number, options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: PublicStatusPageController.url(args, options),
    method: 'get',
})

/**
* @see \App\Http\Controllers\PublicStatusPageController::__invoke
* @see app/Http/Controllers/PublicStatusPageController.php:15
* @route '/status/{slug}'
*/
PublicStatusPageControllerForm.head = (args: { slug: string | number } | [slug: string | number ] | string | number, options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: PublicStatusPageController.url(args, {
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'HEAD',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'get',
})

PublicStatusPageController.form = PublicStatusPageControllerForm

export default PublicStatusPageController