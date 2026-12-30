import { queryParams, type RouteQueryOptions, type RouteDefinition, type RouteFormDefinition } from './../../../../wayfinder'
/**
* @see \App\Http\Controllers\ApiDocsController::__invoke
* @see app/Http/Controllers/ApiDocsController.php:17
* @route '/api-docs'
*/
const ApiDocsController = (options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: ApiDocsController.url(options),
    method: 'get',
})

ApiDocsController.definition = {
    methods: ["get","head"],
    url: '/api-docs',
} satisfies RouteDefinition<["get","head"]>

/**
* @see \App\Http\Controllers\ApiDocsController::__invoke
* @see app/Http/Controllers/ApiDocsController.php:17
* @route '/api-docs'
*/
ApiDocsController.url = (options?: RouteQueryOptions) => {
    return ApiDocsController.definition.url + queryParams(options)
}

/**
* @see \App\Http\Controllers\ApiDocsController::__invoke
* @see app/Http/Controllers/ApiDocsController.php:17
* @route '/api-docs'
*/
ApiDocsController.get = (options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: ApiDocsController.url(options),
    method: 'get',
})

/**
* @see \App\Http\Controllers\ApiDocsController::__invoke
* @see app/Http/Controllers/ApiDocsController.php:17
* @route '/api-docs'
*/
ApiDocsController.head = (options?: RouteQueryOptions): RouteDefinition<'head'> => ({
    url: ApiDocsController.url(options),
    method: 'head',
})

/**
* @see \App\Http\Controllers\ApiDocsController::__invoke
* @see app/Http/Controllers/ApiDocsController.php:17
* @route '/api-docs'
*/
const ApiDocsControllerForm = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: ApiDocsController.url(options),
    method: 'get',
})

/**
* @see \App\Http\Controllers\ApiDocsController::__invoke
* @see app/Http/Controllers/ApiDocsController.php:17
* @route '/api-docs'
*/
ApiDocsControllerForm.get = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: ApiDocsController.url(options),
    method: 'get',
})

/**
* @see \App\Http\Controllers\ApiDocsController::__invoke
* @see app/Http/Controllers/ApiDocsController.php:17
* @route '/api-docs'
*/
ApiDocsControllerForm.head = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: ApiDocsController.url({
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'HEAD',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'get',
})

ApiDocsController.form = ApiDocsControllerForm

export default ApiDocsController