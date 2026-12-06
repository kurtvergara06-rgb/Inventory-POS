<?php

namespace App\Services;

use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\File;

final class BusinessSettings
{
    /** @return array<string,mixed> */
    public static function schema(): array
    {
        return json_decode(File::get(resource_path('business-settings.json')), true, 512, JSON_THROW_ON_ERROR);
    }

    /** @return array{configuration:array<string,array<string,string|bool>>,revision:int} */
    public static function snapshot(): array
    {
        $row = DB::table('business_settings')->where('id', 1)->first();
        $stored = $row ? json_decode($row->configuration, true, 512, JSON_THROW_ON_ERROR) : [];
        $configuration = [];
        foreach (self::schema()['sections'] as $name => $section) {
            foreach ($section['groups'] as $group) {
                foreach ($group['fields'] as $field) {
                    $value = $stored[$name][$field['key']] ?? $field['initial'];
                    $configuration[$name][$field['key']] = gettype($value) === gettype($field['initial']) ? $value : $field['initial'];
                }
            }
        }

        return ['configuration' => $configuration, 'revision' => $row->revision ?? 0];
    }

    /** @return array<string,bool|string> */
    public static function payments(): array
    {
        return self::snapshot()['configuration']['payments'];
    }
}
