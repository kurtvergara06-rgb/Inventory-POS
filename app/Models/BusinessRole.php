<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class BusinessRole extends Model
{
    protected $table = 'roles';

    protected $fillable = ['name'];
}
