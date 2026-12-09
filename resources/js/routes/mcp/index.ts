import { queryParams, type RouteQueryOptions, type RouteDefinition, type RouteFormDefinition } from './../../wayfinder'
import tokens from './tokens'
import connections from './connections'
/**
* @see \App\Http\Controllers\Settings\McpController::edit
* @see app/Http/Controllers/Settings/McpController.php:30
* @route '/app/settings/mcp'
*/
export const edit = (options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: edit.url(options),
    method: 'get',
})

edit.definition = {
    methods: ["get","head"],
    url: '/app/settings/mcp',
} satisfies RouteDefinition<["get","head"]>

/**
* @see \App\Http\Controllers\Settings\McpController::edit
* @see app/Http/Controllers/Settings/McpController.php:30
* @route '/app/settings/mcp'
*/
edit.url = (options?: RouteQueryOptions) => {
    return edit.definition.url + queryParams(options)
}

/**
* @see \App\Http\Controllers\Settings\McpController::edit
* @see app/Http/Controllers/Settings/McpController.php:30
* @route '/app/settings/mcp'
*/
edit.get = (options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: edit.url(options),
    method: 'get',
})

/**
* @see \App\Http\Controllers\Settings\McpController::edit
* @see app/Http/Controllers/Settings/McpController.php:30
* @route '/app/settings/mcp'
*/
edit.head = (options?: RouteQueryOptions): RouteDefinition<'head'> => ({
    url: edit.url(options),
    method: 'head',
})

/**
* @see \App\Http\Controllers\Settings\McpController::edit
* @see app/Http/Controllers/Settings/McpController.php:30
* @route '/app/settings/mcp'
*/
const editForm = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: edit.url(options),
    method: 'get',
})

/**
* @see \App\Http\Controllers\Settings\McpController::edit
* @see app/Http/Controllers/Settings/McpController.php:30
* @route '/app/settings/mcp'
*/
editForm.get = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: edit.url(options),
    method: 'get',
})

/**
* @see \App\Http\Controllers\Settings\McpController::edit
* @see app/Http/Controllers/Settings/McpController.php:30
* @route '/app/settings/mcp'
*/
editForm.head = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: edit.url({
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'HEAD',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'get',
})

edit.form = editForm

const mcp = {
    edit: Object.assign(edit, edit),
    tokens: Object.assign(tokens, tokens),
    connections: Object.assign(connections, connections),
}

export default mcp