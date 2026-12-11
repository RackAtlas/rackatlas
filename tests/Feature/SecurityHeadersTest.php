<?php

namespace Tests\Feature;

use Tests\TestCase;

class SecurityHeadersTest extends TestCase
{
    public function test_responses_carry_the_security_headers(): void
    {
        $response = $this->get('/up', ['X-Forwarded-Proto' => 'https']);

        $response->assertHeader('Permissions-Policy');
        $response->assertHeader('Cross-Origin-Opener-Policy', 'same-origin');

        if (file_exists(public_path('hot'))) {
            $this->markTestIncomplete('The Vite dev server is running, so the Content-Security-Policy is skipped.');
        }

        $response->assertHeader('Content-Security-Policy');
        $response->assertHeader('Content-Security-Policy-Report-Only');
    }

    public function test_hsts_is_sent_only_over_https(): void
    {
        $this->get('http://localhost/up')->assertHeaderMissing('Strict-Transport-Security');
        $this->get('https://localhost/up')->assertHeader('Strict-Transport-Security');
    }

    public function test_inline_scripts_are_allowed_only_with_the_nonce_of_the_response(): void
    {
        if (file_exists(public_path('hot'))) {
            $this->markTestIncomplete('The Vite dev server is running, so the Content-Security-Policy is skipped.');
        }

        $response = $this->get('/');
        $policy = (string) $response->headers->get('Content-Security-Policy');
        $content = (string) $response->getContent();

        $this->assertMatchesRegularExpression("/script-src 'self' 'nonce-([^']+)'/", $policy);
        $this->assertStringNotContainsString("'unsafe-inline'", $policy);

        $matches = [];
        $this->assertSame(1, preg_match("/'nonce-([^']+)'/", $policy, $matches));
        $this->assertNotSame('', $matches[1] ?? '');
        $this->assertStringContainsString('nonce="'.($matches[1] ?? '').'"', $content);
    }

    public function test_a_tampered_appearance_cookie_cannot_break_out_of_the_inline_script(): void
    {
        $this->withUnencryptedCookie('appearance', 'x</script><script>alert(1)</script>')
            ->get('/')
            ->assertDontSee('alert(1)', false);
    }
}
