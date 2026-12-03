@component('mail::message')
# {{ __('The mail configuration works') }}

{{ __('If you are reading this, :app can send emails. Invitations and password messages will reach their recipients.', ['app' => $appName]) }}

@component('mail::table')
| | |
|:---|:---|
| {{ __('Triggered by') }} | {{ $triggeredBy }} |
| {{ __('Mailer') }} | {{ $mailer }} |
@if($host)
| {{ __('SMTP host') }} | {{ $host }} |
@endif
| {{ __('Sender address') }} | {{ $from }} |
| {{ __('Application address') }} | {{ $appUrl }} |
@endcomponent

@component('mail::subcopy')
{{ __('Check the application address: it appears in every link sent out. If it says localhost here, recipients will not be able to open their links.') }}
@endcomponent

{{ $appName }}
@endcomponent
