<?php

return [
    App\Providers\AppServiceProvider::class,
    App\Providers\FortifyServiceProvider::class,
    App\Providers\ManagedSettingsServiceProvider::class,
    \SocialiteProviders\Manager\ServiceProvider::class, // add
];
