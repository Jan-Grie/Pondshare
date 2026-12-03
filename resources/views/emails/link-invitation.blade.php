@component('mail::message')
# {{ __('Files have been shared with you') }}

@if($senderName)
{{ __(':sender has shared files with you.', ['sender' => $senderName]) }}
@else
{{ __('Someone has shared files with you.') }}
@endif

**{{ $pond->name }}**

@if($note)
@component('mail::panel')
{{ $note }}
@endcomponent
@endif

@component('mail::button', ['url' => $url])
{{ $link->allowsDownload() && $link->allowsUpload()
    ? __('Open files')
    : ($link->allowsDownload() ? __('Download files') : __('Upload files')) }}
@endcomponent

@if($passwordFollows)
@component('mail::panel')
{{ __('This link is password protected. You will receive the password in a separate email.') }}
@endcomponent
@endif

@if($link->expires_at)
{{ __('This link is valid until :date.', ['date' => $link->expires_at->format('d.m.Y')]) }}
@endif

{{ __('This link is personal and intended for you.') }}

@component('mail::subcopy')
{{ __('If the button does not work, copy this address into your browser:') }}
[{{ $url }}]({{ $url }})
@endcomponent

{{ $appName }}
@endcomponent
