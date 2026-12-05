import { registerPlugin } from '@capacitor/core';
import { Geolocation } from '@capacitor/geolocation';
import { MediaSession } from '@capgo/capacitor-media-session';
window.DoosNative={Geolocation,MediaSession,isNative:()=>registerPlugin!==undefined&&!!window.Capacitor?.isNativePlatform?.()};
