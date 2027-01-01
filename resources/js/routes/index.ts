import { queryParams, type RouteQueryOptions, type RouteDefinition, type RouteFormDefinition } from './../wayfinder'
/**
* @see \Laravel\Fortify\Http\Controllers\AuthenticatedSessionController::login
* @see vendor/laravel/fortify/src/Http/Controllers/AuthenticatedSessionController.php:47
* @route '/login'
*/
export const login = (options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: login.url(options),
    method: 'get',
})

login.definition = {
    methods: ["get","head"],
    url: '/login',
} satisfies RouteDefinition<["get","head"]>

/**
* @see \Laravel\Fortify\Http\Controllers\AuthenticatedSessionController::login
* @see vendor/laravel/fortify/src/Http/Controllers/AuthenticatedSessionController.php:47
* @route '/login'
*/
login.url = (options?: RouteQueryOptions) => {
    return login.definition.url + queryParams(options)
}

/**
* @see \Laravel\Fortify\Http\Controllers\AuthenticatedSessionController::login
* @see vendor/laravel/fortify/src/Http/Controllers/AuthenticatedSessionController.php:47
* @route '/login'
*/
login.get = (options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: login.url(options),
    method: 'get',
})

/**
* @see \Laravel\Fortify\Http\Controllers\AuthenticatedSessionController::login
* @see vendor/laravel/fortify/src/Http/Controllers/AuthenticatedSessionController.php:47
* @route '/login'
*/
login.head = (options?: RouteQueryOptions): RouteDefinition<'head'> => ({
    url: login.url(options),
    method: 'head',
})

/**
* @see \Laravel\Fortify\Http\Controllers\AuthenticatedSessionController::login
* @see vendor/laravel/fortify/src/Http/Controllers/AuthenticatedSessionController.php:47
* @route '/login'
*/
const loginForm = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: login.url(options),
    method: 'get',
})

/**
* @see \Laravel\Fortify\Http\Controllers\AuthenticatedSessionController::login
* @see vendor/laravel/fortify/src/Http/Controllers/AuthenticatedSessionController.php:47
* @route '/login'
*/
loginForm.get = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: login.url(options),
    method: 'get',
})

/**
* @see \Laravel\Fortify\Http\Controllers\AuthenticatedSessionController::login
* @see vendor/laravel/fortify/src/Http/Controllers/AuthenticatedSessionController.php:47
* @route '/login'
*/
loginForm.head = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: login.url({
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'HEAD',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'get',
})

login.form = loginForm

/**
* @see \Laravel\Fortify\Http\Controllers\AuthenticatedSessionController::logout
* @see vendor/laravel/fortify/src/Http/Controllers/AuthenticatedSessionController.php:100
* @route '/logout'
*/
export const logout = (options?: RouteQueryOptions): RouteDefinition<'post'> => ({
    url: logout.url(options),
    method: 'post',
})

logout.definition = {
    methods: ["post"],
    url: '/logout',
} satisfies RouteDefinition<["post"]>

/**
* @see \Laravel\Fortify\Http\Controllers\AuthenticatedSessionController::logout
* @see vendor/laravel/fortify/src/Http/Controllers/AuthenticatedSessionController.php:100
* @route '/logout'
*/
logout.url = (options?: RouteQueryOptions) => {
    return logout.definition.url + queryParams(options)
}

/**
* @see \Laravel\Fortify\Http\Controllers\AuthenticatedSessionController::logout
* @see vendor/laravel/fortify/src/Http/Controllers/AuthenticatedSessionController.php:100
* @route '/logout'
*/
logout.post = (options?: RouteQueryOptions): RouteDefinition<'post'> => ({
    url: logout.url(options),
    method: 'post',
})

/**
* @see \Laravel\Fortify\Http\Controllers\AuthenticatedSessionController::logout
* @see vendor/laravel/fortify/src/Http/Controllers/AuthenticatedSessionController.php:100
* @route '/logout'
*/
const logoutForm = (options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: logout.url(options),
    method: 'post',
})

/**
* @see \Laravel\Fortify\Http\Controllers\AuthenticatedSessionController::logout
* @see vendor/laravel/fortify/src/Http/Controllers/AuthenticatedSessionController.php:100
* @route '/logout'
*/
logoutForm.post = (options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: logout.url(options),
    method: 'post',
})

logout.form = logoutForm

/**
* @see \Laravel\Fortify\Http\Controllers\RegisteredUserController::register
* @see vendor/laravel/fortify/src/Http/Controllers/RegisteredUserController.php:41
* @route '/register'
*/
export const register = (options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: register.url(options),
    method: 'get',
})

register.definition = {
    methods: ["get","head"],
    url: '/register',
} satisfies RouteDefinition<["get","head"]>

/**
* @see \Laravel\Fortify\Http\Controllers\RegisteredUserController::register
* @see vendor/laravel/fortify/src/Http/Controllers/RegisteredUserController.php:41
* @route '/register'
*/
register.url = (options?: RouteQueryOptions) => {
    return register.definition.url + queryParams(options)
}

/**
* @see \Laravel\Fortify\Http\Controllers\RegisteredUserController::register
* @see vendor/laravel/fortify/src/Http/Controllers/RegisteredUserController.php:41
* @route '/register'
*/
register.get = (options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: register.url(options),
    method: 'get',
})

/**
* @see \Laravel\Fortify\Http\Controllers\RegisteredUserController::register
* @see vendor/laravel/fortify/src/Http/Controllers/RegisteredUserController.php:41
* @route '/register'
*/
register.head = (options?: RouteQueryOptions): RouteDefinition<'head'> => ({
    url: register.url(options),
    method: 'head',
})

/**
* @see \Laravel\Fortify\Http\Controllers\RegisteredUserController::register
* @see vendor/laravel/fortify/src/Http/Controllers/RegisteredUserController.php:41
* @route '/register'
*/
const registerForm = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: register.url(options),
    method: 'get',
})

/**
* @see \Laravel\Fortify\Http\Controllers\RegisteredUserController::register
* @see vendor/laravel/fortify/src/Http/Controllers/RegisteredUserController.php:41
* @route '/register'
*/
registerForm.get = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: register.url(options),
    method: 'get',
})

/**
* @see \Laravel\Fortify\Http\Controllers\RegisteredUserController::register
* @see vendor/laravel/fortify/src/Http/Controllers/RegisteredUserController.php:41
* @route '/register'
*/
registerForm.head = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: register.url({
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'HEAD',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'get',
})

register.form = registerForm

/**
* @see vendor/laravel/mcp/src/Server/Registrar.php:52
* @route '/mcp'
*/
export const mcp = (options?: RouteQueryOptions): RouteDefinition<'post'> => ({
    url: mcp.url(options),
    method: 'post',
})

mcp.definition = {
    methods: ["post"],
    url: '/mcp',
} satisfies RouteDefinition<["post"]>

/**
* @see vendor/laravel/mcp/src/Server/Registrar.php:52
* @route '/mcp'
*/
mcp.url = (options?: RouteQueryOptions) => {
    return mcp.definition.url + queryParams(options)
}

/**
* @see vendor/laravel/mcp/src/Server/Registrar.php:52
* @route '/mcp'
*/
mcp.post = (options?: RouteQueryOptions): RouteDefinition<'post'> => ({
    url: mcp.url(options),
    method: 'post',
})

/**
* @see vendor/laravel/mcp/src/Server/Registrar.php:52
* @route '/mcp'
*/
const mcpForm = (options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: mcp.url(options),
    method: 'post',
})

/**
* @see vendor/laravel/mcp/src/Server/Registrar.php:52
* @route '/mcp'
*/
mcpForm.post = (options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: mcp.url(options),
    method: 'post',
})

mcp.form = mcpForm

/**
* @see \App\Http\Controllers\HomeController::__invoke
* @see app/Http/Controllers/HomeController.php:19
* @route '/'
*/
export const home = (options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: home.url(options),
    method: 'get',
})

home.definition = {
    methods: ["get","head"],
    url: '/',
} satisfies RouteDefinition<["get","head"]>

/**
* @see \App\Http\Controllers\HomeController::__invoke
* @see app/Http/Controllers/HomeController.php:19
* @route '/'
*/
home.url = (options?: RouteQueryOptions) => {
    return home.definition.url + queryParams(options)
}

/**
* @see \App\Http\Controllers\HomeController::__invoke
* @see app/Http/Controllers/HomeController.php:19
* @route '/'
*/
home.get = (options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: home.url(options),
    method: 'get',
})

/**
* @see \App\Http\Controllers\HomeController::__invoke
* @see app/Http/Controllers/HomeController.php:19
* @route '/'
*/
home.head = (options?: RouteQueryOptions): RouteDefinition<'head'> => ({
    url: home.url(options),
    method: 'head',
})

/**
* @see \App\Http\Controllers\HomeController::__invoke
* @see app/Http/Controllers/HomeController.php:19
* @route '/'
*/
const homeForm = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: home.url(options),
    method: 'get',
})

/**
* @see \App\Http\Controllers\HomeController::__invoke
* @see app/Http/Controllers/HomeController.php:19
* @route '/'
*/
homeForm.get = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: home.url(options),
    method: 'get',
})

/**
* @see \App\Http\Controllers\HomeController::__invoke
* @see app/Http/Controllers/HomeController.php:19
* @route '/'
*/
homeForm.head = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: home.url({
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'HEAD',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'get',
})

home.form = homeForm

/**
* @see \App\Http\Controllers\PrivacyController::__invoke
* @see app/Http/Controllers/PrivacyController.php:15
* @route '/privacy'
*/
export const privacy = (options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: privacy.url(options),
    method: 'get',
})

privacy.definition = {
    methods: ["get","head"],
    url: '/privacy',
} satisfies RouteDefinition<["get","head"]>

/**
* @see \App\Http\Controllers\PrivacyController::__invoke
* @see app/Http/Controllers/PrivacyController.php:15
* @route '/privacy'
*/
privacy.url = (options?: RouteQueryOptions) => {
    return privacy.definition.url + queryParams(options)
}

/**
* @see \App\Http\Controllers\PrivacyController::__invoke
* @see app/Http/Controllers/PrivacyController.php:15
* @route '/privacy'
*/
privacy.get = (options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: privacy.url(options),
    method: 'get',
})

/**
* @see \App\Http\Controllers\PrivacyController::__invoke
* @see app/Http/Controllers/PrivacyController.php:15
* @route '/privacy'
*/
privacy.head = (options?: RouteQueryOptions): RouteDefinition<'head'> => ({
    url: privacy.url(options),
    method: 'head',
})

/**
* @see \App\Http\Controllers\PrivacyController::__invoke
* @see app/Http/Controllers/PrivacyController.php:15
* @route '/privacy'
*/
const privacyForm = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: privacy.url(options),
    method: 'get',
})

/**
* @see \App\Http\Controllers\PrivacyController::__invoke
* @see app/Http/Controllers/PrivacyController.php:15
* @route '/privacy'
*/
privacyForm.get = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: privacy.url(options),
    method: 'get',
})

/**
* @see \App\Http\Controllers\PrivacyController::__invoke
* @see app/Http/Controllers/PrivacyController.php:15
* @route '/privacy'
*/
privacyForm.head = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: privacy.url({
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'HEAD',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'get',
})

privacy.form = privacyForm

/**
* @see \App\Http\Controllers\DemoController::__invoke
* @see app/Http/Controllers/DemoController.php:15
* @route '/demo'
*/
export const demo = (options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: demo.url(options),
    method: 'get',
})

demo.definition = {
    methods: ["get","head"],
    url: '/demo',
} satisfies RouteDefinition<["get","head"]>

/**
* @see \App\Http\Controllers\DemoController::__invoke
* @see app/Http/Controllers/DemoController.php:15
* @route '/demo'
*/
demo.url = (options?: RouteQueryOptions) => {
    return demo.definition.url + queryParams(options)
}

/**
* @see \App\Http\Controllers\DemoController::__invoke
* @see app/Http/Controllers/DemoController.php:15
* @route '/demo'
*/
demo.get = (options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: demo.url(options),
    method: 'get',
})

/**
* @see \App\Http\Controllers\DemoController::__invoke
* @see app/Http/Controllers/DemoController.php:15
* @route '/demo'
*/
demo.head = (options?: RouteQueryOptions): RouteDefinition<'head'> => ({
    url: demo.url(options),
    method: 'head',
})

/**
* @see \App\Http\Controllers\DemoController::__invoke
* @see app/Http/Controllers/DemoController.php:15
* @route '/demo'
*/
const demoForm = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: demo.url(options),
    method: 'get',
})

/**
* @see \App\Http\Controllers\DemoController::__invoke
* @see app/Http/Controllers/DemoController.php:15
* @route '/demo'
*/
demoForm.get = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: demo.url(options),
    method: 'get',
})

/**
* @see \App\Http\Controllers\DemoController::__invoke
* @see app/Http/Controllers/DemoController.php:15
* @route '/demo'
*/
demoForm.head = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: demo.url({
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'HEAD',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'get',
})

demo.form = demoForm

/**
* @see \App\Http\Controllers\ApiDocsController::__invoke
* @see app/Http/Controllers/ApiDocsController.php:17
* @route '/api-docs'
*/
export const apiDocs = (options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: apiDocs.url(options),
    method: 'get',
})

apiDocs.definition = {
    methods: ["get","head"],
    url: '/api-docs',
} satisfies RouteDefinition<["get","head"]>

/**
* @see \App\Http\Controllers\ApiDocsController::__invoke
* @see app/Http/Controllers/ApiDocsController.php:17
* @route '/api-docs'
*/
apiDocs.url = (options?: RouteQueryOptions) => {
    return apiDocs.definition.url + queryParams(options)
}

/**
* @see \App\Http\Controllers\ApiDocsController::__invoke
* @see app/Http/Controllers/ApiDocsController.php:17
* @route '/api-docs'
*/
apiDocs.get = (options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: apiDocs.url(options),
    method: 'get',
})

/**
* @see \App\Http\Controllers\ApiDocsController::__invoke
* @see app/Http/Controllers/ApiDocsController.php:17
* @route '/api-docs'
*/
apiDocs.head = (options?: RouteQueryOptions): RouteDefinition<'head'> => ({
    url: apiDocs.url(options),
    method: 'head',
})

/**
* @see \App\Http\Controllers\ApiDocsController::__invoke
* @see app/Http/Controllers/ApiDocsController.php:17
* @route '/api-docs'
*/
const apiDocsForm = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: apiDocs.url(options),
    method: 'get',
})

/**
* @see \App\Http\Controllers\ApiDocsController::__invoke
* @see app/Http/Controllers/ApiDocsController.php:17
* @route '/api-docs'
*/
apiDocsForm.get = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: apiDocs.url(options),
    method: 'get',
})

/**
* @see \App\Http\Controllers\ApiDocsController::__invoke
* @see app/Http/Controllers/ApiDocsController.php:17
* @route '/api-docs'
*/
apiDocsForm.head = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: apiDocs.url({
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'HEAD',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'get',
})

apiDocs.form = apiDocsForm

/**
* @see \App\Http\Controllers\CrawlerController::robots
* @see app/Http/Controllers/CrawlerController.php:12
* @route '/robots.txt'
*/
export const robots = (options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: robots.url(options),
    method: 'get',
})

robots.definition = {
    methods: ["get","head"],
    url: '/robots.txt',
} satisfies RouteDefinition<["get","head"]>

/**
* @see \App\Http\Controllers\CrawlerController::robots
* @see app/Http/Controllers/CrawlerController.php:12
* @route '/robots.txt'
*/
robots.url = (options?: RouteQueryOptions) => {
    return robots.definition.url + queryParams(options)
}

/**
* @see \App\Http\Controllers\CrawlerController::robots
* @see app/Http/Controllers/CrawlerController.php:12
* @route '/robots.txt'
*/
robots.get = (options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: robots.url(options),
    method: 'get',
})

/**
* @see \App\Http\Controllers\CrawlerController::robots
* @see app/Http/Controllers/CrawlerController.php:12
* @route '/robots.txt'
*/
robots.head = (options?: RouteQueryOptions): RouteDefinition<'head'> => ({
    url: robots.url(options),
    method: 'head',
})

/**
* @see \App\Http\Controllers\CrawlerController::robots
* @see app/Http/Controllers/CrawlerController.php:12
* @route '/robots.txt'
*/
const robotsForm = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: robots.url(options),
    method: 'get',
})

/**
* @see \App\Http\Controllers\CrawlerController::robots
* @see app/Http/Controllers/CrawlerController.php:12
* @route '/robots.txt'
*/
robotsForm.get = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: robots.url(options),
    method: 'get',
})

/**
* @see \App\Http\Controllers\CrawlerController::robots
* @see app/Http/Controllers/CrawlerController.php:12
* @route '/robots.txt'
*/
robotsForm.head = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: robots.url({
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'HEAD',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'get',
})

robots.form = robotsForm

/**
* @see \App\Http\Controllers\CrawlerController::sitemap
* @see app/Http/Controllers/CrawlerController.php:29
* @route '/sitemap.xml'
*/
export const sitemap = (options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: sitemap.url(options),
    method: 'get',
})

sitemap.definition = {
    methods: ["get","head"],
    url: '/sitemap.xml',
} satisfies RouteDefinition<["get","head"]>

/**
* @see \App\Http\Controllers\CrawlerController::sitemap
* @see app/Http/Controllers/CrawlerController.php:29
* @route '/sitemap.xml'
*/
sitemap.url = (options?: RouteQueryOptions) => {
    return sitemap.definition.url + queryParams(options)
}

/**
* @see \App\Http\Controllers\CrawlerController::sitemap
* @see app/Http/Controllers/CrawlerController.php:29
* @route '/sitemap.xml'
*/
sitemap.get = (options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: sitemap.url(options),
    method: 'get',
})

/**
* @see \App\Http\Controllers\CrawlerController::sitemap
* @see app/Http/Controllers/CrawlerController.php:29
* @route '/sitemap.xml'
*/
sitemap.head = (options?: RouteQueryOptions): RouteDefinition<'head'> => ({
    url: sitemap.url(options),
    method: 'head',
})

/**
* @see \App\Http\Controllers\CrawlerController::sitemap
* @see app/Http/Controllers/CrawlerController.php:29
* @route '/sitemap.xml'
*/
const sitemapForm = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: sitemap.url(options),
    method: 'get',
})

/**
* @see \App\Http\Controllers\CrawlerController::sitemap
* @see app/Http/Controllers/CrawlerController.php:29
* @route '/sitemap.xml'
*/
sitemapForm.get = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: sitemap.url(options),
    method: 'get',
})

/**
* @see \App\Http\Controllers\CrawlerController::sitemap
* @see app/Http/Controllers/CrawlerController.php:29
* @route '/sitemap.xml'
*/
sitemapForm.head = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: sitemap.url({
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'HEAD',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'get',
})

sitemap.form = sitemapForm

/**
* @see \App\Http\Controllers\DashboardController::dashboard
* @see app/Http/Controllers/DashboardController.php:27
* @route '/app'
*/
export const dashboard = (options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: dashboard.url(options),
    method: 'get',
})

dashboard.definition = {
    methods: ["get","head"],
    url: '/app',
} satisfies RouteDefinition<["get","head"]>

/**
* @see \App\Http\Controllers\DashboardController::dashboard
* @see app/Http/Controllers/DashboardController.php:27
* @route '/app'
*/
dashboard.url = (options?: RouteQueryOptions) => {
    return dashboard.definition.url + queryParams(options)
}

/**
* @see \App\Http\Controllers\DashboardController::dashboard
* @see app/Http/Controllers/DashboardController.php:27
* @route '/app'
*/
dashboard.get = (options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: dashboard.url(options),
    method: 'get',
})

/**
* @see \App\Http\Controllers\DashboardController::dashboard
* @see app/Http/Controllers/DashboardController.php:27
* @route '/app'
*/
dashboard.head = (options?: RouteQueryOptions): RouteDefinition<'head'> => ({
    url: dashboard.url(options),
    method: 'head',
})

/**
* @see \App\Http\Controllers\DashboardController::dashboard
* @see app/Http/Controllers/DashboardController.php:27
* @route '/app'
*/
const dashboardForm = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: dashboard.url(options),
    method: 'get',
})

/**
* @see \App\Http\Controllers\DashboardController::dashboard
* @see app/Http/Controllers/DashboardController.php:27
* @route '/app'
*/
dashboardForm.get = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: dashboard.url(options),
    method: 'get',
})

/**
* @see \App\Http\Controllers\DashboardController::dashboard
* @see app/Http/Controllers/DashboardController.php:27
* @route '/app'
*/
dashboardForm.head = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: dashboard.url({
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'HEAD',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'get',
})

dashboard.form = dashboardForm

/**
* @see \App\Http\Controllers\OtherTeamServersController::__invoke
* @see app/Http/Controllers/OtherTeamServersController.php:17
* @route '/app/other-team-servers'
*/
export const otherTeamServers = (options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: otherTeamServers.url(options),
    method: 'get',
})

otherTeamServers.definition = {
    methods: ["get","head"],
    url: '/app/other-team-servers',
} satisfies RouteDefinition<["get","head"]>

/**
* @see \App\Http\Controllers\OtherTeamServersController::__invoke
* @see app/Http/Controllers/OtherTeamServersController.php:17
* @route '/app/other-team-servers'
*/
otherTeamServers.url = (options?: RouteQueryOptions) => {
    return otherTeamServers.definition.url + queryParams(options)
}

/**
* @see \App\Http\Controllers\OtherTeamServersController::__invoke
* @see app/Http/Controllers/OtherTeamServersController.php:17
* @route '/app/other-team-servers'
*/
otherTeamServers.get = (options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: otherTeamServers.url(options),
    method: 'get',
})

/**
* @see \App\Http\Controllers\OtherTeamServersController::__invoke
* @see app/Http/Controllers/OtherTeamServersController.php:17
* @route '/app/other-team-servers'
*/
otherTeamServers.head = (options?: RouteQueryOptions): RouteDefinition<'head'> => ({
    url: otherTeamServers.url(options),
    method: 'head',
})

/**
* @see \App\Http\Controllers\OtherTeamServersController::__invoke
* @see app/Http/Controllers/OtherTeamServersController.php:17
* @route '/app/other-team-servers'
*/
const otherTeamServersForm = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: otherTeamServers.url(options),
    method: 'get',
})

/**
* @see \App\Http\Controllers\OtherTeamServersController::__invoke
* @see app/Http/Controllers/OtherTeamServersController.php:17
* @route '/app/other-team-servers'
*/
otherTeamServersForm.get = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: otherTeamServers.url(options),
    method: 'get',
})

/**
* @see \App\Http\Controllers\OtherTeamServersController::__invoke
* @see app/Http/Controllers/OtherTeamServersController.php:17
* @route '/app/other-team-servers'
*/
otherTeamServersForm.head = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: otherTeamServers.url({
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'HEAD',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'get',
})

otherTeamServers.form = otherTeamServersForm

/**
* @see \App\Http\Controllers\IpInfoController::__invoke
* @see app/Http/Controllers/IpInfoController.php:20
* @route '/app/ip-info'
*/
export const ipInfo = (options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: ipInfo.url(options),
    method: 'get',
})

ipInfo.definition = {
    methods: ["get","head"],
    url: '/app/ip-info',
} satisfies RouteDefinition<["get","head"]>

/**
* @see \App\Http\Controllers\IpInfoController::__invoke
* @see app/Http/Controllers/IpInfoController.php:20
* @route '/app/ip-info'
*/
ipInfo.url = (options?: RouteQueryOptions) => {
    return ipInfo.definition.url + queryParams(options)
}

/**
* @see \App\Http\Controllers\IpInfoController::__invoke
* @see app/Http/Controllers/IpInfoController.php:20
* @route '/app/ip-info'
*/
ipInfo.get = (options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: ipInfo.url(options),
    method: 'get',
})

/**
* @see \App\Http\Controllers\IpInfoController::__invoke
* @see app/Http/Controllers/IpInfoController.php:20
* @route '/app/ip-info'
*/
ipInfo.head = (options?: RouteQueryOptions): RouteDefinition<'head'> => ({
    url: ipInfo.url(options),
    method: 'head',
})

/**
* @see \App\Http\Controllers\IpInfoController::__invoke
* @see app/Http/Controllers/IpInfoController.php:20
* @route '/app/ip-info'
*/
const ipInfoForm = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: ipInfo.url(options),
    method: 'get',
})

/**
* @see \App\Http\Controllers\IpInfoController::__invoke
* @see app/Http/Controllers/IpInfoController.php:20
* @route '/app/ip-info'
*/
ipInfoForm.get = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: ipInfo.url(options),
    method: 'get',
})

/**
* @see \App\Http\Controllers\IpInfoController::__invoke
* @see app/Http/Controllers/IpInfoController.php:20
* @route '/app/ip-info'
*/
ipInfoForm.head = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: ipInfo.url({
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'HEAD',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'get',
})

ipInfo.form = ipInfoForm
