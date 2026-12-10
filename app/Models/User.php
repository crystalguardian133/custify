<?php

namespace App\Models;

// use Illuminate\Contracts\Auth\MustVerifyEmail;
use Database\Factories\UserFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property string|null $spotify_id
 * @property string $name
 * @property string $email
 * @property string|null $spotify_avatar
 * @property string|null $spotify_product
 * @property Carbon|null $email_verified_at
 * @property string $password
 * @property string|null $remember_token
 * @property string|null $spotify_access_token
 * @property string|null $spotify_refresh_token
 * @property Carbon|null $spotify_token_expires_at
 * @property string|null $spotify_scope
 * @property array<string, mixed>|null $preferences
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 */
#[Fillable([
    'name',
    'email',
    'password',
    'spotify_id',
    'spotify_avatar',
    'spotify_product',
    'spotify_access_token',
    'spotify_refresh_token',
    'spotify_token_expires_at',
    'spotify_scope',
    'preferences',
])]
#[Hidden(['password', 'remember_token', 'spotify_access_token', 'spotify_refresh_token'])]
class User extends Authenticatable
{
    /** @use HasFactory<UserFactory> */
    use HasFactory, Notifiable;

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'spotify_token_expires_at' => 'datetime',
            'password' => 'hashed',
            'preferences' => 'array',
        ];
    }
}
