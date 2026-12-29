/* Bitlock's sound engine, dsp.so beside movy-host: plays on Move's speaker and headphones what the computer sends over USB-C.
 * Move's own software does this otherwise, and it is closed while Bitlock runs. usbsound.mjs tells Move's chip to take its input from USB-C,
 * and only then switches this on: without that message the input is the microphone, and playing that on the speaker would howl.
 *
 * Everything but create and destroy runs on the audio thread: no files, no memory requests, no locks, no log.
 *
 * set "usb" "0.0687"   how loud, 0 to 1. Starts at 0, silent
 * get "usb"            "<how loud> <highest input left> <right>", the highest since it was last asked, 0 to 32768 */
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include "plugin_api_v1.h"

#define STEP (1.0f / (0.05f * MOVE_SAMPLE_RATE))   /* from silent to full in 50 ms: a change never clicks */

typedef struct { float want, gain; int peak[2]; } usb_t;
static const host_api_v1_t *g_host;

static void *create(const char *dir, const char *defaults) { (void)dir; (void)defaults; return g_host && g_host->mapped_memory ? calloc(1, sizeof(usb_t)) : NULL; }
static void destroy(void *p) { free(p); }
static void on_midi(void *p, const uint8_t *m, int n, int source) { (void)p; (void)m; (void)n; (void)source; }
static int get_error(void *p, char *buf, int cap) { (void)p; (void)buf; (void)cap; return 0; }

static void set_param(void *p, const char *key, const char *val) {
    if (strcmp(key, "usb")) return;
    float v = strtof(val, NULL);
    ((usb_t *)p)->want = v > 0 ? v < 1 ? v : 1 : 0;   /* what is not a number becomes 0 */
}

static int get_param(void *p, const char *key, char *buf, int cap) {
    usb_t *u = p;
    if (strcmp(key, "usb")) return -1;
    int n = snprintf(buf, (size_t)cap, "%.4f %d %d", (double)u->want, u->peak[0], u->peak[1]);
    u->peak[0] = u->peak[1] = 0;
    return n < cap ? n : -1;
}

static void render(void *p, int16_t *out, int frames) {
    usb_t *u = p;
    int16_t in[MOVE_FRAMES_PER_BLOCK * 2];
    if (frames > MOVE_FRAMES_PER_BLOCK) frames = MOVE_FRAMES_PER_BLOCK;
    memcpy(in, g_host->mapped_memory + g_host->audio_in_offset, (size_t)frames * 4);
    for (int i = 0; i < frames; i++) {
        float d = u->want - u->gain;
        u->gain = d > STEP ? u->gain + STEP : d < -STEP ? u->gain - STEP : u->want;
        for (int c = 0; c < 2; c++) {
            int s = in[2 * i + c], a = s < 0 ? -s : s;
            if (a > u->peak[c]) u->peak[c] = a;
            out[2 * i + c] = (int16_t)((float)s * u->gain);
        }
    }
}

static plugin_api_v2_t g_api = { MOVE_PLUGIN_API_VERSION_2, create, destroy, on_midi, set_param, get_param, get_error, render };
__attribute__((visibility("default"))) plugin_api_v2_t *move_plugin_init_v2(const host_api_v1_t *host) { g_host = host; return &g_api; }
