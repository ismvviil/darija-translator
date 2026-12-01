<?php

// Read-aloud proxy: the browser calls this page, and PHP calls the API with the
// credentials, so they never reach the browser.

declare(strict_types=1);

require dirname(__DIR__) . '/src/bootstrap.php';

function fail(int $status, string $message): never
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode(['message' => $message]);
    exit;
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    header('Allow: POST');
    fail(405, 'Use POST.');
}
if (!csrf_valid($_POST['csrf'] ?? null)) {
    fail(403, 'Your session expired. Reload the page.');
}
session_write_close(); // audio generation takes seconds: don't block other requests

$text = trim(post_string('text'));
if ($text === '') {
    fail(400, 'Nothing to read.');
}

try {
    $wav = make_client()->speech($text);
} catch (TranslatorException $ex) {
    fail($ex->status ?: 502, $ex->getMessage());
}

header('Content-Type: audio/wav');
header('Content-Length: ' . strlen($wav));
echo $wav;
