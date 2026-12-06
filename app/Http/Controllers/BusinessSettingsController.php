<?php

namespace App\Http\Controllers;

use App\Services\BusinessSettings;
use App\Services\InventoryPosting;
use App\Support\Audit;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

final class BusinessSettingsController extends Controller
{
    public function index(Request $request): Response
    {
        abort_unless($request->user()->workspaceRole() === 'Administrator', 403);

        return Inertia::render('business-settings', ['path' => '/'.$request->path(), 'serverSettings' => BusinessSettings::snapshot(), 'activeBranchNames' => DB::table('branches')->where('is_active', true)->orderBy('name')->pluck('name')]);
    }

    public function update(Request $request, string $page): JsonResponse
    {
        $parts = BusinessSettings::schema()['pages'][$page]['parts'] ?? null;
        abort_unless($parts, 404);
        $path = $page === 'general' ? '/business-settings' : '/business-settings/'.$page;

        return DB::transaction(function () use ($request, $parts, $path) {
            InventoryPosting::lock($request->user(), 'Administrator', $path);
            $fields = [];
            foreach ($parts as $part) {
                foreach (BusinessSettings::schema()['sections'][$part]['groups'] as $group) {
                    foreach ($group['fields'] as $field) {
                        $fields[$field['key']] = $field;
                    }
                }
            }
            $rules = ['revision' => ['required', 'integer', 'min:0'], 'values' => ['required', 'array:'.implode(',', array_keys($fields))]];
            foreach ($fields as $key => $f) {
                $r = [($f['required'] ?? false) || isset($f['options']) ? 'required' : 'present'];
                if (is_bool($f['initial'])) {
                    $r[] = 'boolean';
                } else {
                    $r = [...$r, 'nullable', 'string'];
                    if (($f['type'] ?? '') !== 'number') {
                        $r[] = 'max:'.($key === 'logoImage' ? 710000 : (($f['type'] ?? '') === 'textarea' ? 2000 : 255));
                    }
                    if (isset($f['options'])) {
                        $r[] = Rule::in($key === 'defaultBranch' ? ['No preference', ...DB::table('branches')->where('is_active', true)->pluck('name')->all()] : $f['options']);
                    }
                    if (($f['type'] ?? '') === 'number') {
                        $r = [...$r, 'numeric', 'min:'.($f['min'] ?? 0), 'max:'.($f['max'] ?? 100000)];
                    }
                    if (($f['type'] ?? '') === 'email') {
                        $r[] = 'email';
                    }
                    if (($f['type'] ?? '') === 'time') {
                        $r[] = 'date_format:H:i';
                    }
                }
                $rules['values.'.$key] = $r;
            }
            $d = $request->validate($rules);
            $current = BusinessSettings::snapshot();
            if ($current['revision'] !== (int) $d['revision']) {
                abort(response()->json(['message' => 'Settings changed in another session. Reload before saving; your draft has been retained.'], 409));
            }
            if (! empty($d['values']['logoImage'])) {
                $uri = $d['values']['logoImage'];
                $valid = preg_match('#^data:image/(png|jpeg|webp);base64,([A-Za-z0-9+/=]+)$#D', $uri, $m);
                $bytes = $valid ? base64_decode($m[2], true) : false;
                $image = $bytes === false ? false : @getimagesizefromstring($bytes);
                if (! $bytes || strlen($bytes) > 512 * 1024 || ! $image || ! in_array($image['mime'], ['image/png', 'image/jpeg', 'image/webp'], true) || $image[0] > 4000 || $image[1] > 4000) {
                    throw ValidationException::withMessages(['values.logoImage' => 'Choose a valid PNG, JPEG or WebP up to 512 KB and 4000 pixels per side.']);
                }
            }
            $next = $current['configuration'];
            foreach ($parts as $part) {
                foreach (BusinessSettings::schema()['sections'][$part]['groups'] as $group) {
                    foreach ($group['fields'] as $f) {
                        $next[$part][$f['key']] = is_bool($f['initial']) ? (bool) $d['values'][$f['key']] : ($d['values'][$f['key']] ?? '');
                    }
                }
            }
            if (! array_filter(array_intersect_key($next['payments'], array_flip(['cash', 'card', 'gcash', 'maya'])))) {
                throw ValidationException::withMessages(['values.cash' => 'Keep at least one supported payment method enabled.']);
            }
            $revision = $current['revision'] + 1;
            DB::table('business_settings')->updateOrInsert(['id' => 1], ['configuration' => json_encode(array_replace_recursive(json_decode(DB::table('business_settings')->where('id', 1)->value('configuration') ?? '{}', true, 512, JSON_THROW_ON_ERROR), $next), JSON_THROW_ON_ERROR), 'revision' => $revision, 'updated_by' => $request->user()->id, 'updated_at' => now(), ...($current['revision'] === 0 && ! DB::table('business_settings')->exists() ? ['created_at' => now()] : [])]);
            $changes = [];
            foreach ($parts as $part) {
                foreach ($next[$part] as $key => $value) {
                    if ($current['configuration'][$part][$key] !== $value) {
                        $changes[] = ['field' => $part.'.'.$key, 'before' => $key === 'logoImage' ? hash('sha256', (string) $current['configuration'][$part][$key]) : $current['configuration'][$part][$key], 'after' => $key === 'logoImage' ? hash('sha256', (string) $value) : $value];
                    }
                }
            }
            Audit::record('Record', 'Business settings', 'Updated configuration', $path, $changes, actor: $request->user());

            return response()->json(['configuration' => $next, 'revision' => $revision]);
        });
    }
}
