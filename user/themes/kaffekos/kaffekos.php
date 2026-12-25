<?php
namespace Grav\Theme;

use Grav\Common\Theme;

class Kaffekos extends Theme
{
    public static function getSubscribedEvents()
    {
        return [
            'onTwigInitialized' => ['onTwigInitialized', 0],
            'onPageInitialized' => ['onPageInitialized', 0],
        ];
    }

    public function onTwigInitialized()
    {
        $twig = $this->grav['twig'];

        // Class names the Form plugin puts on the contact form, picked up by css/kaffekos.css
        $twig->twig_vars = array_merge($twig->twig_vars, [
            'form_button_outer_classes'       => 'form-actions',
            'form_button_classes'             => 'btn btn-primary',
            'form_errors_classes'             => 'form-errors',
            'form_field_outer_classes'        => 'form-group',
            'form_field_outer_label_classes'  => 'form-label-wrapper',
            'form_field_label_classes'        => 'form-label',
            'form_field_input_classes'        => 'form-input',
            'form_field_textarea_classes'     => 'form-input',
            'form_field_select_classes'       => 'form-input',
        ]);

        $twig->twig->addFunction(new \Twig\TwigFunction('kk_featured_items', [$this, 'featuredItems']));
        $twig->twig->addFunction(new \Twig\TwigFunction('kk_gallery_photos', [$this, 'galleryPhotos']));
        $twig->twig->addFunction(new \Twig\TwigFunction('kk_google_rating', [$this, 'googleRating']));
        $twig->twig->addFunction(new \Twig\TwigFunction('kk_google_review_url', [$this, 'googleReviewUrl']));
        $twig->twig->addFunction(new \Twig\TwigFunction('kk_event_posts', [$this, 'eventPosts']));
        $twig->twig->addFunction(new \Twig\TwigFunction('kk_is_expired', [self::class, 'isExpiredAnnouncement']));
        $twig->twig->addFunction(new \Twig\TwigFunction('kk_lang', [$this, 'activeLang']));
        $twig->twig->addFunction(new \Twig\TwigFunction('kk_lang_urls', [$this, 'languageUrls']));
        $twig->twig->addFunction(new \Twig\TwigFunction('kk_lang_prefix', [$this, 'langPrefix']));
        $twig->twig->addFunction(new \Twig\TwigFunction('kk_date', [$this, 'localDate']));
        $twig->twig->addFunction(new \Twig\TwigFunction('kk_l', [$this, 'localized']));
        $twig->twig->addFunction(new \Twig\TwigFunction('kk_season', [$this, 'seasonActive']));
    }

    /**
     * Is a seasonal home page extra (christmas, quaid) switched on right now? It switches itself on and off:
     * theme config seasonal.<name>.from (first day shown) and seasonal.<name>.until (first day NOT shown), both
     * as Y-m-d in Lahore time (UTC+5, no daylight saving). Empty or missing dates mean it is off.
     */
    public function seasonActive(string $name): bool
    {
        $range = $this->grav['config']->get('themes.kaffekos.seasonal.' . $name);
        $from  = is_array($range) ? (string)($range['from'] ?? '') : '';
        $until = is_array($range) ? (string)($range['until'] ?? '') : '';
        if ($from === '' || $until === '') {
            return false;
        }
        $today = gmdate('Y-m-d', time() + 5 * 3600);

        return $today >= $from && $today < $until;
    }

    /** Language of the current request, e.g. "en" or "no". */
    public function activeLang(): string
    {
        $language = $this->grav['language'];
        return $language->getActive() ?: (string)$language->getDefault();
    }

    /** "" for the default language, "/no" for the others: put it in front of an internal route. */
    public function langPrefix(): string
    {
        $lang = $this->activeLang();
        return $lang === (string)$this->grav['language']->getDefault() ? '' : '/' . $lang;
    }

    /**
     * Addresses of the current page in every supported language, for the language switcher and hreflang links.
     *
     * @return array<string, string> language code => path (with the site's base folder), or full address when $absolute
     */
    public function languageUrls(bool $absolute = false): array
    {
        $language = $this->grav['language'];
        $default  = (string)$language->getDefault();
        $root     = rtrim($this->grav['uri']->rootUrl($absolute), '/');
        $path     = '/' . trim((string)$this->grav['uri']->path(), '/');
        $path     = $path === '/' ? '' : $path;
        $out      = [];
        foreach ($language->getLanguages() as $code) {
            $isDefault  = $code === $default;
            $out[$code] = $root . ($isDefault ? '' : '/' . $code) . $path;
            if ($isDefault && $path === '') {
                $out[$code] .= '/'; // the default-language home page ends in a slash, like its canonical address
            }
        }
        return $out;
    }

    /** Like Twig's date(), but month and day names come out in the active language (theme language file). */
    public function localDate($timestamp, string $format): string
    {
        $timestamp = is_numeric($timestamp) ? (int)$timestamp : (int)strtotime((string)$timestamp);
        if ($this->activeLang() === (string)$this->grav['language']->getDefault()) {
            return date($format, $timestamp);
        }
        $lang  = $this->grav['language'];
        $names = function (string $key) use ($lang): array {
            return array_map('trim', explode(',', (string)$lang->translate($key)));
        };
        $months = $names('KK.DATE.MONTHS');
        $mshort = $names('KK.DATE.MONTHS_SHORT');
        $days   = $names('KK.DATE.DAYS');
        $dshort = $names('KK.DATE.DAYS_SHORT');

        $out = '';
        for ($i = 0, $n = strlen($format); $i < $n; $i++) {
            $c = $format[$i];
            if ($c === '\\' && $i + 1 < $n) {
                $out .= $format[++$i];
            } elseif ($c === 'F' && count($months) === 12) {
                $out .= $months[(int)date('n', $timestamp) - 1];
            } elseif ($c === 'M' && count($mshort) === 12) {
                $out .= $mshort[(int)date('n', $timestamp) - 1];
            } elseif ($c === 'l' && count($days) === 7) {
                $out .= $days[(int)date('N', $timestamp) - 1];
            } elseif ($c === 'D' && count($dshort) === 7) {
                $out .= $dshort[(int)date('N', $timestamp) - 1];
            } else {
                $out .= date($c, $timestamp);
            }
        }
        return $out;
    }

    /**
     * A theme setting in the visitor's language. Each translatable setting has an optional twin with a
     * language suffix (footer.about, footer.about_no). The twin wins when it is filled in, otherwise the main one is used.
     */
    public function localized(string $path)
    {
        $config = $this->grav['config'];
        $lang   = $this->activeLang();
        if ($lang !== (string)$this->grav['language']->getDefault()) {
            $twin = $config->get('themes.kaffekos.' . $path . '_' . $lang);
            if (is_string($twin) && trim($twin) !== '') {
                return $twin;
            }
        }
        return $config->get('themes.kaffekos.' . $path);
    }

    /**
     * An "Upcoming event" post is only an announcement: once the event is over it disappears from the site
     * by itself. "Over" means the optional Ends time (Lahore time) has passed, or, without one, the day of the
     * event has ended (midnight, site timezone). Recaps (type Event / Activity / News) always stay.
     */
    public static function isExpiredAnnouncement($post): bool
    {
        $header = $post->header();
        if (($header->kind ?? '') !== 'upcoming') {
            return false;
        }
        $end = trim((string)($header->event_end ?? ''));
        if ($end !== '') {
            try {
                return (new \DateTime($end, new \DateTimeZone('Asia/Karachi')))->getTimestamp() <= time();
            } catch (\Exception $e) {
                // unreadable date: fall back to the event day below
            }
        }
        return (int)$post->date() < strtotime('today');
    }

    /**
     * Published posts under the Events page, minus announcements whose day has passed.
     *
     * @return array<int, object>
     */
    public function eventPosts($eventsPage): array
    {
        $out = [];
        if (!$eventsPage) {
            return $out;
        }
        foreach ($eventsPage->children()->published() as $post) {
            if (!self::isExpiredAnnouncement($post)) {
                $out[] = $post;
            }
        }
        return $out;
    }

    /** Someone opens the direct link of a finished announcement: send them to the Events list. */
    public function onPageInitialized()
    {
        $page = $this->grav['page'] ?? null;
        if ($page && $page->template() === 'blog-item' && self::isExpiredAnnouncement($page)) {
            $parent = $page->parent();
            $this->grav->redirectLangSafe($parent ? $parent->route() : '/');
        }
    }

    /**
     * Menu items flagged "Show on Home page" across all published categories under the Menu page.
     *
     * @return array<int, array{item: array, cat: object, image: mixed}>
     */
    public function featuredItems($menuPage, $limit = 6): array
    {
        $out = [];
        if (!$menuPage) {
            return $out;
        }
        foreach ($menuPage->children()->published() as $cat) {
            $header = $cat->header();
            $media  = $cat->media();
            foreach ((array)($header->items ?? []) as $item) {
                if (empty($item['featured']) || !empty($item['soldout']) || empty($item['name'])) {
                    continue;
                }
                $image = !empty($item['image']) && isset($media[$item['image']]) ? $media[$item['image']] : null;
                $out[] = ['item' => $item, 'cat' => $cat, 'image' => $image];
            }
        }
        return $limit > 0 ? array_slice($out, 0, (int)$limit) : $out;
    }

    /**
     * Photos for the gallery: the captioned list if the editor made one, otherwise every uploaded image.
     *
     * @return array<int, array{media: mixed, caption: string}>
     */
    public function galleryPhotos($galleryPage, $limit = 0, $random = false): array
    {
        $out = [];
        if (!$galleryPage) {
            return $out;
        }
        $media  = $galleryPage->media();
        $listed = (array)($galleryPage->header()->photos ?? []);

        if ($listed) {
            foreach ($listed as $photo) {
                $name = $photo['image'] ?? null;
                if ($name && isset($media[$name])) {
                    $out[] = ['media' => $media[$name], 'caption' => (string)($photo['caption'] ?? '')];
                }
            }
        } else {
            // all() rather than images(): Grav files SVGs under "vector", not "image"
            foreach ($media->all() as $file) {
                if (strpos((string)$file->get('mime'), 'image/') === 0) {
                    $out[] = ['media' => $file, 'caption' => ''];
                }
            }
        }
        if ($random) {
            shuffle($out);
        }
        return $limit > 0 ? array_slice($out, 0, (int)$limit) : $out;
    }

    private bool $ratingDone = false;
    private ?array $ratingResult = null;

    /**
     * Live Google rating + review count for the café (Places API "Place Details").
     * Needs user/config/google-places.yaml (git-ignored): api_key + place_id. Without it, or if Google can't be reached,
     * returns the last good value, or null so templates fall back to the text typed in the admin.
     *
     * Google bills this API, so the number of calls is limited hard, in this order:
     *  - the numbers are refreshed at most every N hours (theme setting, default 6),
     *  - at most N calls per day and N per month (theme settings), failed calls included,
     *  - only ONE visitor at a time may call Google (file lock), everybody else gets the stored numbers.
     * The state lives in user/data/kaffekos/ (NOT in Grav's cache, which is wiped on every deploy, settings save and update).
     *
     * @return array{rating: float, count: int}|null
     */
    public function googleRating(): ?array
    {
        if ($this->ratingDone) {
            return $this->ratingResult;
        }
        $this->ratingDone = true;

        $cfg   = $this->grav['config'];
        $key   = trim((string)$cfg->get('google-places.api_key'));
        $place = trim((string)$cfg->get('google-places.place_id'));
        if ($key === '' || $place === '') {
            return null;
        }

        // Limits come from Admin -> Themes -> Kaffekos -> Google Rating
        $refreshHours = max(1, min(168, (int)$cfg->get('themes.kaffekos.google.refresh_hours', 6)));
        $maxDay       = max(1, min(100, (int)$cfg->get('themes.kaffekos.google.max_calls_per_day', 6)));
        $maxMonth     = max(1, min(900, (int)$cfg->get('themes.kaffekos.google.max_calls_per_month', 150)));

        $dir = rtrim((string)$this->grav['locator']->findResource('user://data', true, true), '/') . '/kaffekos';
        if (!is_dir($dir) && !@mkdir($dir, 0775, true) && !is_dir($dir)) {
            return null;
        }
        $base  = $dir . '/google-rating-' . substr(md5($place), 0, 10);
        $state = $this->readRatingState($base . '.json');

        $now = time();
        if (empty($state['next']) || $state['next'] <= $now) {
            $lock = @fopen($base . '.lock', 'c');
            if ($lock && flock($lock, LOCK_EX | LOCK_NB)) {
                // somebody may have refreshed while we were waiting: look again under the lock
                $state = $this->readRatingState($base . '.json');
                if (empty($state['next']) || $state['next'] <= $now) {
                    $lahore = $now + 5 * 3600;
                    $day    = gmdate('Y-m-d', $lahore);
                    $month  = gmdate('Y-m', $lahore);
                    if (($state['day'] ?? '') !== $day) {
                        $state['day']       = $day;
                        $state['calls_day'] = 0;
                    }
                    if (($state['month'] ?? '') !== $month) {
                        $state['month']       = $month;
                        $state['calls_month'] = 0;
                    }
                    if (($state['calls_day'] ?? 0) < $maxDay && ($state['calls_month'] ?? 0) < $maxMonth) {
                        $state['calls_day']++;
                        $state['calls_month']++;
                        // count the call and hold the next one back BEFORE asking Google, so a crash or timeout can't cause a retry storm
                        $state['next'] = $now + 15 * 60;
                        $this->writeRatingState($base . '.json', $state);

                        $fresh = $this->fetchGooglePlace($key, $place, (string)$cfg->get('google-places.endpoint'));
                        if ($fresh) {
                            $state = $fresh + ['next' => $now + $refreshHours * 3600] + $state;
                            $state['rating'] = $fresh['rating'];
                            $state['count']  = $fresh['count'];
                            $state['next']   = $now + $refreshHours * 3600;
                        }
                        $this->grav['log']->info('Kaffekos Google rating: called Google (' . ($fresh ? 'ok' : 'failed') . '), today ' . $state['calls_day'] . '/' . $maxDay . ', month ' . $state['calls_month'] . '/' . $maxMonth);
                    } else {
                        $state['next'] = $now + 15 * 60; // limit reached: look again later, no call
                    }
                    $this->writeRatingState($base . '.json', $state);
                }
                flock($lock, LOCK_UN);
            }
            if ($lock) {
                fclose($lock);
            }
        }

        if (isset($state['rating'], $state['count'])) {
            $this->ratingResult = ['rating' => (float)$state['rating'], 'count' => (int)$state['count']];
        }
        return $this->ratingResult;
    }

    /**
     * Facts about the Google limiter for the admin (Home dashboard widget and the Google Rating tab).
     *
     * @return array<string, mixed>  level = ok | warn | limit | off
     */
    public static function googleStatusData(): array
    {
        $out = ['level' => 'off', 'setup' => false, 'rating' => null, 'count' => null, 'calls_day' => 0, 'max_day' => 6,
            'calls_month' => 0, 'max_month' => 150, 'next_in' => null, 'refresh_hours' => 6, 'message' => ''];
        try {
            $grav  = \Grav\Common\Grav::instance();
            $cfg   = $grav['config'];
            $place = trim((string)$cfg->get('google-places.place_id'));
            $out['max_day']       = max(1, min(100, (int)$cfg->get('themes.kaffekos.google.max_calls_per_day', 6)));
            $out['max_month']     = max(1, min(900, (int)$cfg->get('themes.kaffekos.google.max_calls_per_month', 150)));
            $out['refresh_hours'] = max(1, min(168, (int)$cfg->get('themes.kaffekos.google.refresh_hours', 6)));
            if (trim((string)$cfg->get('google-places.api_key')) === '' || $place === '') {
                $out['message'] = 'NOT SET UP: the file user/config/google-places.yaml with the API key and Place ID is missing on this server. The Home page shows the typed numbers.';
                return $out;
            }
            $out['setup'] = true;
            $file = rtrim((string)$grav['locator']->findResource('user://data', true, true), '/') . '/kaffekos/google-rating-' . substr(md5($place), 0, 10) . '.json';
            $json = is_file($file) ? @file_get_contents($file) : false;
            $st   = is_string($json) ? json_decode($json, true) : null;
            if (!is_array($st)) {
                $out['level']   = 'ok';
                $out['message'] = 'No call to Google yet. The first visitor of the Home page triggers it.';
                return $out;
            }

            $now    = time();
            $lahore = $now + 5 * 3600;
            $out['calls_day']   = (($st['day'] ?? '') === gmdate('Y-m-d', $lahore)) ? (int)($st['calls_day'] ?? 0) : 0;
            $out['calls_month'] = (($st['month'] ?? '') === gmdate('Y-m', $lahore)) ? (int)($st['calls_month'] ?? 0) : 0;
            if (isset($st['rating'], $st['count'])) {
                $out['rating'] = (float)$st['rating'];
                $out['count']  = (int)$st['count'];
            }
            if (!empty($st['next'])) {
                $out['next_in'] = (int)$st['next'] - $now;
            }

            $out['level'] = 'ok';
            if ($out['calls_month'] >= $out['max_month']) {
                $out['level']   = 'limit';
                $out['message'] = 'MONTHLY LIMIT REACHED: no more calls to Google until next month.';
            } elseif ($out['calls_day'] >= $out['max_day']) {
                $out['level']   = 'limit';
                $out['message'] = 'DAILY LIMIT REACHED: no more calls to Google until tomorrow.';
            } elseif ($out['calls_month'] >= $out['max_month'] * 0.8) {
                $out['level']   = 'warn';
                $out['message'] = 'Almost at the monthly limit.';
            } elseif ($out['rating'] === null) {
                $out['level']   = 'warn';
                $out['message'] = 'No successful answer from Google yet. The Home page shows the typed numbers.';
            }
        } catch (\Throwable $e) {
            $out['message'] = 'Status not available.';
        }
        return $out;
    }

    /** The same facts as one plain-text line (Admin -> Themes -> Kaffekos -> Google Rating, via data-text@ in the blueprint). */
    public static function googleStatusText(): string
    {
        $d = self::googleStatusData();
        if (!$d['setup'] || $d['calls_day'] + $d['calls_month'] === 0 && $d['rating'] === null) {
            return $d['message'] . (!$d['setup'] ? '' : ' Limits: ' . $d['max_day'] . ' a day, ' . $d['max_month'] . ' a month.');
        }
        $parts = [];
        $parts[] = $d['rating'] !== null ? 'Google says ' . number_format($d['rating'], 1) . ' stars from ' . $d['count'] . ' reviews' : 'No successful answer from Google yet (the Home page shows the typed numbers)';
        $parts[] = 'calls today: ' . $d['calls_day'] . ' of ' . $d['max_day'];
        $parts[] = 'this month: ' . $d['calls_month'] . ' of ' . $d['max_month'];
        if ($d['next_in'] !== null) {
            $in = $d['next_in'];
            $parts[] = $in > 0 ? 'next refresh in about ' . ($in >= 3600 ? round($in / 3600, 1) . ' hours' : max(1, (int)ceil($in / 60)) . ' minutes') : 'next refresh at the next visit';
        }
        $text = implode(' · ', $parts) . '.';
        return in_array($d['level'], ['limit', 'warn'], true) && $d['message'] !== '' && $d['rating'] !== null ? $d['message'] . ' ' . $text : $text;
    }

    private function readRatingState(string $file): array
    {
        $json = is_file($file) ? @file_get_contents($file) : false;
        $data = is_string($json) ? json_decode($json, true) : null;
        return is_array($data) ? $data : [];
    }

    /** Write to a temporary file and rename it, so a reader never sees a half-written file. */
    private function writeRatingState(string $file, array $state): void
    {
        $tmp = $file . '.' . getmypid() . '.tmp';
        if (@file_put_contents($tmp, json_encode($state)) !== false) {
            @rename($tmp, $file);
        }
    }

    /**
     * Link that opens Google's "write a review" form for the café (used for the QR code and button on the Home page).
     * Uses the link typed in Themes -> Kaffekos -> Google Rating if there is one, otherwise builds Google's official
     * link from the Place ID in user/config/google-places.yaml. Returns null when neither exists.
     */
    public function googleReviewUrl(): ?string
    {
        $cfg    = $this->grav['config'];
        $manual = trim((string)$cfg->get('themes.kaffekos.google.review_url'));
        if ($manual !== '' && preg_match('#^https://#i', $manual)) {
            return $manual;
        }
        $place = trim((string)$cfg->get('google-places.place_id'));
        return $place !== '' ? 'https://search.google.com/local/writereview?placeid=' . rawurlencode($place) : null;
    }

    private function fetchGooglePlace(string $key, string $place, string $endpoint = ''): ?array
    {
        $base = rtrim($endpoint !== '' ? $endpoint : 'https://places.googleapis.com/v1/places', '/');
        $ch   = curl_init($base . '/' . rawurlencode($place));
        curl_setopt_array($ch, [
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_CONNECTTIMEOUT => 2,
            CURLOPT_TIMEOUT        => 4,
            CURLOPT_HTTPHEADER     => ['X-Goog-Api-Key: ' . $key, 'X-Goog-FieldMask: rating,userRatingCount'],
        ]);
        $body = curl_exec($ch);
        $code = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
        $err  = curl_error($ch);
        curl_close($ch);

        $json   = is_string($body) ? json_decode($body, true) : null;
        $rating = is_array($json) ? ($json['rating'] ?? null) : null;
        $count  = is_array($json) ? ($json['userRatingCount'] ?? null) : null;
        if ($code === 200 && is_numeric($rating) && is_numeric($count) && $rating >= 1 && $rating <= 5 && $count > 0) {
            return ['rating' => round((float)$rating, 1), 'count' => (int)$count];
        }

        $why = $err ?: (is_array($json) ? ($json['error']['message'] ?? 'unexpected response') : 'no response');
        $this->grav['log']->warning('Kaffekos Google rating: HTTP ' . $code . ' ' . $why);
        return null;
    }
}
