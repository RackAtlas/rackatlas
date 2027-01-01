import { queryParams, type RouteQueryOptions, type RouteDefinition, type RouteFormDefinition } from './../../../../wayfinder'
/**
* @see \App\Http\Controllers\OtherTeamServersController::__invoke
* @see app/Http/Controllers/OtherTeamServersController.php:17
* @route '/app/other-team-servers'
*/
const OtherTeamServersController = (options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: OtherTeamServersController.url(options),
    method: 'get',
})

OtherTeamServersController.definition = {
    methods: ["get","head"],
    url: '/app/other-team-servers',
} satisfies RouteDefinition<["get","head"]>

/**
* @see \App\Http\Controllers\OtherTeamServersController::__invoke
* @see app/Http/Controllers/OtherTeamServersController.php:17
* @route '/app/other-team-servers'
*/
OtherTeamServersController.url = (options?: RouteQueryOptions) => {
    return OtherTeamServersController.definition.url + queryParams(options)
}

/**
* @see \App\Http\Controllers\OtherTeamServersController::__invoke
* @see app/Http/Controllers/OtherTeamServersController.php:17
* @route '/app/other-team-servers'
*/
OtherTeamServersController.get = (options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: OtherTeamServersController.url(options),
    method: 'get',
})

/**
* @see \App\Http\Controllers\OtherTeamServersController::__invoke
* @see app/Http/Controllers/OtherTeamServersController.php:17
* @route '/app/other-team-servers'
*/
OtherTeamServersController.head = (options?: RouteQueryOptions): RouteDefinition<'head'> => ({
    url: OtherTeamServersController.url(options),
    method: 'head',
})

/**
* @see \App\Http\Controllers\OtherTeamServersController::__invoke
* @see app/Http/Controllers/OtherTeamServersController.php:17
* @route '/app/other-team-servers'
*/
const OtherTeamServersControllerForm = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: OtherTeamServersController.url(options),
    method: 'get',
})

/**
* @see \App\Http\Controllers\OtherTeamServersController::__invoke
* @see app/Http/Controllers/OtherTeamServersController.php:17
* @route '/app/other-team-servers'
*/
OtherTeamServersControllerForm.get = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: OtherTeamServersController.url(options),
    method: 'get',
})

/**
* @see \App\Http\Controllers\OtherTeamServersController::__invoke
* @see app/Http/Controllers/OtherTeamServersController.php:17
* @route '/app/other-team-servers'
*/
OtherTeamServersControllerForm.head = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: OtherTeamServersController.url({
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'HEAD',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'get',
})

OtherTeamServersController.form = OtherTeamServersControllerForm

export default OtherTeamServersController