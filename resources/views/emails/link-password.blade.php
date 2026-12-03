@component('mail::message')
# {{ __('Your password') }}

{{ __('This is the password for the files in :pond.', ['pond' => $pond->name]) }}

@component('mail::panel')
# {{ $password }}
@endcomponent

{{ __('The link itself is in a separate email.') }}

@if($senderName)
{{ __('Shared by :sender.', ['sender' => $senderName]) }}
@endif

@component('mail::subcopy')
{{ __('Please keep this password to yourself and do not forward this email.') }}
@endcomponent

{{ $appName }}
@endcomponent
