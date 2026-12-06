import { registerPlugin } from '@capacitor/core';
import { Geolocation } from '@capacitor/geolocation';
import { MediaSession } from '@capgo/capacitor-media-session';
import { Preferences } from '@capacitor/preferences';
window.DoosNative={Geolocation,MediaSession,Preferences,isNative:()=>registerPlugin!==undefined&&!!window.Capacitor?.isNativePlatform?.()};
