<?php

declare(strict_types=1);

require __DIR__ . '/TranslatorClient.php';

/**
 * Settings, in order of priority: environment variables, then config.local.php, then defaults.
 *
 * @return array{api_url:string, username:string, password:string}
 */
function load_config(): array
{
    $config = ['api_url' => 'http://localhost:8080', 'username' => 'admin', 'password' => ''];

    $localFile = dirname(__DIR__) . '/config.local.php';
    if (is_file($localFile)) {
        $config = array_merge($config, require $localFile);
    }

    foreach (['api_url' => 'TRANSLATOR_API_URL', 'username' => 'APP_USER', 'password' => 'APP_PASSWORD'] as $key => $var) {
        $value = getenv($var);
        if ($value !== false && $value !== '') {
            $config[$key] = $value;
        }
    }
    return $config;
}

function make_client(): TranslatorClient
{
    $config = load_config();
    if ($config['password'] === '') {
        throw new TranslatorException(
            'No API password configured. Copy config.local.example.php to config.local.php and fill it in.'
        );
    }
    return new TranslatorClient($config['api_url'], $config['username'], $config['password']);
}

/** Starts the session and returns the anti-CSRF token. */
function csrf_token(): string
{
    if (session_status() !== PHP_SESSION_ACTIVE) {
        session_start(['cookie_httponly' => true, 'cookie_samesite' => 'Strict']);
    }
    return $_SESSION['csrf'] ??= bin2hex(random_bytes(32));
}

function csrf_valid(mixed $token): bool
{
    return is_string($token) && hash_equals(csrf_token(), $token);
}

/** Reads a POST field as a string (ignores arrays and missing values). */
function post_string(string $name): string
{
    $value = $_POST[$name] ?? '';
    return is_string($value) ? $value : '';
}

function e(string $value): string
{
    return htmlspecialchars($value, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
}
