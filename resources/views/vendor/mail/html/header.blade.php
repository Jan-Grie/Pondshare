@props(['url'])
@php($eigenesLogo = \App\Models\SystemSetting::appLogoUrl())
<tr>
<td class="header">
<a href="{{ $url }}" style="display: inline-block;">
@if ($eigenesLogo !== 'default')
{{-- White-Label: das Kundenlogo steht im Kopf, die Pondshare-Zeile entfaellt. --}}
<img src="{{ $eigenesLogo }}" class="logo" alt="{{ trim($slot) }}">
@else
<img src="{{ asset('brand/logo-email-weiss.png') }}" class="logo" alt="{{ trim($slot) }}">
@endif
</a>
</td>
</tr>
