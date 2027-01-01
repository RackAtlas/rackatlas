import { queryParams, type RouteQueryOptions, type RouteDefinition, type RouteFormDefinition } from './../../../../wayfinder'
/**
* @see \App\Http\Controllers\IpInfoController::__invoke
* @see app/Http/Controllers/IpInfoController.php:20
* @route '/app/ip-info'
*/
const IpInfoController = (options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: IpInfoController.url(options),
    method: 'get',
})

IpInfoController.definition = {
    methods: ["get","head"],
    url: '/app/ip-info',
} satisfies RouteDefinition<["get","head"]>

/**
* @see \App\Http\Controllers\IpInfoController::__invoke
* @see app/Http/Controllers/IpInfoController.php:20
* @route '/app/ip-info'
*/
IpInfoController.url = (options?: RouteQueryOptions) => {
    return IpInfoController.definition.url + queryParams(options)
}

/**
* @see \App\Http\Controllers\IpInfoController::__invoke
* @see app/Http/Controllers/IpInfoController.php:20
* @route '/app/ip-info'
*/
IpInfoController.get = (options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: IpInfoController.url(options),
    method: 'get',
})

/**
* @see \App\Http\Controllers\IpInfoController::__invoke
* @see app/Http/Controllers/IpInfoController.php:20
* @route '/app/ip-info'
*/
IpInfoController.head = (options?: RouteQueryOptions): RouteDefinition<'head'> => ({
    url: IpInfoController.url(options),
    method: 'head',
})

/**
* @see \App\Http\Controllers\IpInfoController::__invoke
* @see app/Http/Controllers/IpInfoController.php:20
* @route '/app/ip-info'
*/
const IpInfoControllerForm = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: IpInfoController.url(options),
    method: 'get',
})

/**
* @see \App\Http\Controllers\IpInfoController::__invoke
* @see app/Http/Controllers/IpInfoController.php:20
* @route '/app/ip-info'
*/
IpInfoControllerForm.get = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: IpInfoController.url(options),
    method: 'get',
})

/**
* @see \App\Http\Controllers\IpInfoController::__invoke
* @see app/Http/Controllers/IpInfoController.php:20
* @route '/app/ip-info'
*/
IpInfoControllerForm.head = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: IpInfoController.url({
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'HEAD',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'get',
})

IpInfoController.form = IpInfoControllerForm

export default IpInfoController