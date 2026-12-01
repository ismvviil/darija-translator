<?php

declare(strict_types=1);

/** Error returned by (or while reaching) the Darija Translator API. */
final class TranslatorException extends RuntimeException
{
    public function __construct(string $message, public readonly int $status = 0)
    {
        parent::__construct($message);
    }
}

/**
 * Minimal client for the Darija Translator REST API (HTTP Basic auth).
 *
 * Uses the cURL extension when it is available, and PHP's built-in HTTP stream
 * wrapper otherwise, so no extension is required for a plain http:// API.
 * (An https:// API needs either cURL or openssl.)
 */
final class TranslatorClient
{
    private const CONNECT_TIMEOUT = 10;
    private const TIMEOUT = 70;

    private string $baseUrl;

    public function __construct(
        string $baseUrl,
        private readonly string $username,
        private readonly string $password,
    ) {
        $this->baseUrl = rtrim($baseUrl, '/');
        if (!preg_match('#^https?://#i', $this->baseUrl)) {
            throw new TranslatorException('The API URL must start with http:// or https://');
        }
    }

    /**
     * Calls POST /api/translator/translate.
     *
     * @return array{originalText:string, translation:string, transliteration?:?string,
     *               sourceLang:string, targetLang:string, model:string}
     */
    public function translate(string $text, string $sourceLang = 'auto'): array
    {
        $body = $this->post(
            '/api/translator/translate',
            ['text' => $text, 'sourceLang' => $sourceLang],
            'application/json',
        );
        $data = json_decode($body, true);
        if (!is_array($data) || !isset($data['translation'])) {
            throw new TranslatorException('The server sent an unexpected answer.');
        }
        return $data;
    }

    /** Calls POST /api/translator/speech and returns the WAV audio bytes. */
    public function speech(string $text): string
    {
        return $this->post('/api/translator/speech', ['text' => $text], 'audio/wav, application/json');
    }

    private function post(string $path, array $payload, string $accept): string
    {
        $url = $this->baseUrl . $path;
        $json = json_encode($payload, JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE);
        $headers = [
            'Content-Type: application/json',
            'Accept: ' . $accept,
            'Authorization: Basic ' . base64_encode($this->username . ':' . $this->password),
        ];

        [$status, $body] = function_exists('curl_init')
            ? $this->sendWithCurl($url, $headers, $json)
            : $this->sendWithStream($url, $headers, $json);

        if ($status !== 200) {
            throw new TranslatorException($this->errorMessage($status, $body), $status);
        }
        return $body;
    }

    /** @return array{0:int, 1:string} HTTP status and body */
    private function sendWithCurl(string $url, array $headers, string $json): array
    {
        $ch = curl_init($url);
        curl_setopt_array($ch, [
            CURLOPT_POST => true,
            CURLOPT_POSTFIELDS => $json,
            CURLOPT_HTTPHEADER => $headers,
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_FOLLOWLOCATION => false,
            CURLOPT_CONNECTTIMEOUT => self::CONNECT_TIMEOUT,
            CURLOPT_TIMEOUT => self::TIMEOUT,
        ]);
        $body = curl_exec($ch);
        if ($body === false) {
            throw new TranslatorException($this->unreachableMessage());
        }
        return [(int) curl_getinfo($ch, CURLINFO_RESPONSE_CODE), (string) $body];
    }

    /** @return array{0:int, 1:string} HTTP status and body */
    private function sendWithStream(string $url, array $headers, string $json): array
    {
        $context = stream_context_create(['http' => [
            'method' => 'POST',
            'header' => implode("\r\n", $headers),
            'content' => $json,
            'timeout' => self::TIMEOUT,
            'ignore_errors' => true, // keep the body of 4xx/5xx answers
            'follow_location' => 0,  // never forward the credentials elsewhere
        ]]);

        $body = @file_get_contents($url, false, $context);
        if ($body === false) {
            throw new TranslatorException($this->unreachableMessage());
        }
        $responseHeaders = function_exists('http_get_last_response_headers')
            ? (http_get_last_response_headers() ?? [])
            : ($http_response_header ?? []);
        $status = 0;
        if (preg_match('#^HTTP/\S+\s+(\d{3})#', $responseHeaders[0] ?? '', $m)) {
            $status = (int) $m[1];
        }
        return [$status, $body];
    }

    private function unreachableMessage(): string
    {
        return "Cannot reach the API at {$this->baseUrl}. Is the backend running?";
    }

    private function errorMessage(int $status, string $body): string
    {
        $data = json_decode($body, true);
        $details = is_array($data) && !empty($data['details']) ? implode(', ', $data['details']) : null;
        $message = is_array($data) ? ($data['message'] ?? null) : null;

        return match ($status) {
            400 => $details ?? $message ?? 'Invalid text.',
            401 => 'Wrong API username or password. Check config.local.php.',
            429 => 'Translation quota exceeded. Please wait a moment and retry.',
            502 => 'The translation engine (Gemini) failed. Please retry.',
            503 => 'The server has no Gemini API key configured.',
            default => $message ?? "Server error (HTTP $status).",
        };
    }
}
