<?php

namespace App\Http\Controllers\Settings;

use App\Http\Controllers\Controller;
use App\Http\Requests\Settings\ProfileDeleteRequest;
use App\Http\Requests\Settings\ProfileUpdateRequest;
use Illuminate\Contracts\Auth\MustVerifyEmail;
use Illuminate\Database\QueryException;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class ProfileController extends Controller
{
    /**
     * Show the user's profile settings page.
     */
    public function edit(Request $request): Response
    {
        return Inertia::render('settings/profile', [
            'mustVerifyEmail' => $request->user() instanceof MustVerifyEmail,
            'status' => $request->session()->get('status'),
        ]);
    }

    /**
     * Update the user's profile information.
     */
    public function update(ProfileUpdateRequest $request): RedirectResponse
    {
        DB::transaction(function () use ($request) {
            $user = $request->user()->newQuery()->whereKey($request->user()->id)->lockForUpdate()->firstOrFail();
            $changes = $request->validated();
            if ((($changes['name'] ?? $user->name) !== $user->name || ($changes['email'] ?? $user->email) !== $user->email)
                && DB::table('register_shifts')->where('cashier_id', $user->id)->whereNull('closed_at')->exists()) {
                throw ValidationException::withMessages(['name' => 'Close the active shift before changing your account identity.']);
            }
            $user->fill($changes);
            if ($user->isDirty('email')) {
                $user->email_verified_at = null;
            }
            $user->save();
        });

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Profile updated.')]);

        return to_route('profile.edit');
    }

    /**
     * Delete the user's profile.
     */
    public function destroy(ProfileDeleteRequest $request): RedirectResponse
    {
        $user = $request->user();

        if ($user->businessRoles()->exists() || $user->assignedBranches()->exists()) {
            return back()->withErrors(['account' => __('Your account has a role or branch assignment. Contact your administrator before deleting your account.')]);
        }

        try {
            DB::transaction(function () use ($user) {
                if (! $user->delete() || $user->newQuery()->whereKey($user->getKey())->exists()) {
                    throw ValidationException::withMessages(['account' => __('Account deletion could not be completed.')]);
                }
            });
        } catch (QueryException $exception) {
            if ((string) $exception->getCode() !== '23503') {
                throw $exception;
            }

            return back()->withErrors(['account' => __('Your account is linked to existing records. Contact your administrator before deleting your account.')]);
        }

        // The account no longer exists; do not rotate and persist its remember token.
        Auth::guard('web')->logoutCurrentDevice();

        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return redirect('/');
    }
}
