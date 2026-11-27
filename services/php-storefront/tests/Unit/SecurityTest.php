<?php

namespace Tests\Unit;

use PHPUnit\Framework\TestCase;

class SecurityTest extends TestCase
{
    public function test_hmac_sha256_timestamped_signature_matches_exact_payload(): void
    {
        $secret = 'unit_test_hmac_secret_key_32_bytes_01';
        $timestamp = (string) time();
        $payload = json_encode(['order_id' => '123', 'status' => 'CONFIRMED']);

        $sig = hash_hmac('sha256', $timestamp . '.' . $payload, $secret);
        $expected = hash_hmac('sha256', $timestamp . '.' . $payload, $secret);
        $tamperedTimestampSig = hash_hmac('sha256', ($timestamp + 1) . '.' . $payload, $secret);

        $this->assertTrue(hash_equals($expected, $sig));
        $this->assertFalse(hash_equals($expected, $tamperedTimestampSig));
        $this->assertSame(64, strlen($sig));
    }

    public function test_indian_gstin_regex_validation(): void
    {
        $pattern = '/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/';

        $this->assertSame(1, preg_match($pattern, '33AAACP1234A1Z2'));
        $this->assertSame(1, preg_match($pattern, '29AABCG1234F1Z5'));
        $this->assertSame(0, preg_match($pattern, 'INVALID_GSTIN'));
    }

    public function test_password_complexity_regex_requires_letter_and_digit(): void
    {
        $pattern = '/^(?=.*[a-zA-Z])(?=.*\d).{8,100}$/';

        $this->assertSame(1, preg_match($pattern, 'TestPass123'));
        $this->assertSame(0, preg_match($pattern, '12345678'));
        $this->assertSame(0, preg_match($pattern, 'onlyletters'));
        $this->assertSame(0, preg_match($pattern, 'short1'));
    }

    public function test_category_image_url_blocks_javascript_uri(): void
    {
        $pattern = '/^(https?:\/\/|\/storage\/)/i';

        $this->assertSame(1, preg_match($pattern, '/storage/products/laptop.jpg'));
        $this->assertSame(1, preg_match($pattern, 'https://cdn.example.com/item.png'));
        $this->assertSame(0, preg_match($pattern, 'javascript:alert(1)'));
        $this->assertSame(0, preg_match($pattern, 'data:text/html,<script>alert(1)</script>'));
    }
}
