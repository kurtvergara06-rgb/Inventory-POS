<?php

return [
    'render' => (bool) env('RENDER', false),
    'staging_test_accounts' => [
        'enabled' => (bool) env('STAGING_TEST_ACCOUNTS_ENABLED', false),
        'password' => env('STAGING_TEST_ACCOUNTS_PASSWORD'),
    ],
];
