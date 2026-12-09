<?php

namespace App\Http\Requests\Settings;

use App\Concerns\ProfileValidationRules;
use App\Http\Controllers\Admin\ImpersonationController;
use Closure;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Validator;

class ProfileUpdateRequest extends FormRequest
{
    use ProfileValidationRules;

    /**
     * Get the validation rules that apply to the request.
     *
     * The email address is where a password reset goes, so a new one needs the current password: a stolen
     * session alone must not be enough to take the account over.
     *
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            ...$this->profileRules($this->user()->id),
            'current_password' => $this->changesEmail()
                ? ['required', 'string', 'current_password']
                : ['nullable'],
        ];
    }

    /**
     * An administrator working in the account of a user may not move it to another email address.
     *
     * @return array<int, Closure(Validator): void>
     */
    public function after(): array
    {
        return [
            function (Validator $validator): void {
                if ($this->changesEmail() && $this->session()->has(ImpersonationController::SESSION_KEY)) {
                    $validator->errors()->add('email', __('This is not possible while you are signed in as another user.'));
                }
            },
        ];
    }

    public function changesEmail(): bool
    {
        return is_string($this->input('email')) && $this->input('email') !== $this->user()->email;
    }
}
