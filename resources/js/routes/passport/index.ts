import { queryParams, type RouteQueryOptions, type RouteDefinition, type RouteFormDefinition } from './../../wayfinder'
import token0f65b5 from './token'
import authorizations from './authorizations'
/**
* @see \Laravel\Passport\Http\Controllers\AccessTokenController::token
* @see vendor/laravel/passport/src/Http/Controllers/AccessTokenController.php:25
* @route '/oauth/token'
*/
export const token = (options?: RouteQueryOptions): RouteDefinition<'post'> => ({
    url: token.url(options),
    method: 'post',
})

token.definition = {
    methods: ["post"],
    url: '/oauth/token',
} satisfies RouteDefinition<["post"]>

/**
* @see \Laravel\Passport\Http\Controllers\AccessTokenController::token
* @see vendor/laravel/passport/src/Http/Controllers/AccessTokenController.php:25
* @route '/oauth/token'
*/
token.url = (options?: RouteQueryOptions) => {
    return token.definition.url + queryParams(options)
}

/**
* @see \Laravel\Passport\Http\Controllers\AccessTokenController::token
* @see vendor/laravel/passport/src/Http/Controllers/AccessTokenController.php:25
* @route '/oauth/token'
*/
token.post = (options?: RouteQueryOptions): RouteDefinition<'post'> => ({
    url: token.url(options),
    method: 'post',
})

/**
* @see \Laravel\Passport\Http\Controllers\AccessTokenController::token
* @see vendor/laravel/passport/src/Http/Controllers/AccessTokenController.php:25
* @route '/oauth/token'
*/
const tokenForm = (options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: token.url(options),
    method: 'post',
})

/**
* @see \Laravel\Passport\Http\Controllers\AccessTokenController::token
* @see vendor/laravel/passport/src/Http/Controllers/AccessTokenController.php:25
* @route '/oauth/token'
*/
tokenForm.post = (options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: token.url(options),
    method: 'post',
})

token.form = tokenForm

const passport = {
    token: Object.assign(token, token0f65b5),
    authorizations: Object.assign(authorizations, authorizations),
}

export default passport