<?php

declare(strict_types=1);

require dirname(__DIR__) . '/src/bootstrap.php';

const LANGUAGES = [
    'auto' => 'Auto-detect',
    'en' => 'English',
    'fr' => 'French',
    'es' => 'Spanish',
    'ar' => 'Arabic (MSA)',
    'de' => 'German',
];
const MAX_LENGTH = 5000;

$token = csrf_token();
$text = '';
$sourceLang = 'auto';
$result = null;
$error = null;

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $text = trim(post_string('text'));
    $sourceLang = array_key_exists(post_string('sourceLang'), LANGUAGES) ? post_string('sourceLang') : 'auto';

    if (!csrf_valid($_POST['csrf'] ?? null)) {
        $error = 'Your session expired. Please submit the form again.';
    } elseif ($text === '') {
        $error = 'Please type some text to translate.';
    } else {
        try {
            $result = make_client()->translate($text, $sourceLang);
        } catch (TranslatorException $ex) {
            $error = $ex->getMessage();
        }
    }
}
?>
<!doctype html>
<html lang="en">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Darija Translator — PHP client</title>
    <link rel="icon" type="image/svg+xml" href="favicon.svg">
    <link rel="stylesheet" href="style.css">
</head>
<body>
<main>
    <header>
        <h1><img src="favicon.svg" alt="" width="36" height="36" class="logo"> Darija Translator</h1>
        <p class="muted">PHP client for the LLM-powered REST service</p>
    </header>

    <form method="post" action="index.php" class="card" id="translateForm">
        <input type="hidden" name="csrf" value="<?= e($token) ?>">

        <label for="sourceLang">From</label>
        <select name="sourceLang" id="sourceLang">
            <?php foreach (LANGUAGES as $code => $label): ?>
                <option value="<?= e($code) ?>" <?= $code === $sourceLang ? 'selected' : '' ?>><?= e($label) ?></option>
            <?php endforeach; ?>
        </select>

        <label for="text">Text to translate</label>
        <textarea name="text" id="text" rows="6" maxlength="<?= MAX_LENGTH ?>" required
                  placeholder="Type or paste your text…"><?= e($text) ?></textarea>

        <button type="submit" class="primary" id="submitBtn">Translate to Darija</button>
        <div id="loader" hidden>
            <div class="logo-loader" role="status" aria-label="Translating…">
              <img src="./logo-1a-red.png" alt=""><img src="./logo-1b-blue.png" alt=""><img src="./logo-1c-green.png" alt="">
              <div class="road"></div>
            </div>
        </div>
    </form>

    <?php if ($error !== null): ?>
        <div class="error" role="alert"><?= e($error) ?></div>
    <?php endif; ?>

    <?php if ($result !== null): ?>
        <section class="card result">
            <p class="muted meta"><?= e(strtoupper((string) ($result['sourceLang'] ?? 'auto'))) ?> → Darija
                · <?= e((string) ($result['model'] ?? '')) ?></p>
            <p class="translation" id="translation" dir="rtl" lang="ar"><?= e((string) $result['translation']) ?></p>
            <?php if (!empty($result['transliteration'])): ?>
                <p class="transliteration muted"><?= e((string) $result['transliteration']) ?></p>
            <?php endif; ?>
            <div class="actions">
                <button type="button" id="speakBtn" data-token="<?= e($token) ?>">🔊 Read aloud</button>
                <button type="button" id="copyBtn">📋 Copy</button>
            </div>
            <p class="error" id="speechError" role="alert" hidden></p>
        </section>
    <?php endif; ?>
</main>
<script src="app.js"></script>
</body>
</html>
