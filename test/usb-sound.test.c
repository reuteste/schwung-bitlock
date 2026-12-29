// Bitlock's sound engine, as movy-host drives it: silent until told, then what came in, only quieter.
#include <assert.h>
#include <math.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include "plugin_api_v1.h"
plugin_api_v2_t *move_plugin_init_v2(const host_api_v1_t *);
static uint8_t map[4096]; static int16_t *in = (int16_t *)(map + MOVE_AUDIO_IN_OFFSET), out[256]; static char buf[64];
static plugin_api_v2_t *api; static void *u; static double phase;
static void ok(const char *what, int yes) { printf("%s  %s\n", yes ? "ok" : "FAILED", what); if (!yes) exit(1); }
static int most(int blocks, double amp) {   /* plays a sine and gives the highest output of the last block */
    int m = 0;
    for (int b = 0; b < blocks; b++) {
        for (int i = 0; i < 128; i++, phase += 2 * M_PI * 1000 / 44100) { in[2 * i] = (int16_t)(amp * sin(phase)); in[2 * i + 1] = (int16_t)(-amp * sin(phase) / 2); }
        memset(out, 0x55, sizeof out); api->render_block(u, out, 128); m = 0;
        for (int i = 0; i < 256; i++) if (abs(out[i]) > m) m = abs(out[i]);
    }
    return m;
}
int main(void) {
    host_api_v1_t h = { .api_version = 1, .mapped_memory = NULL, .audio_in_offset = MOVE_AUDIO_IN_OFFSET };
    api = move_plugin_init_v2(&h); ok("no memory of the hardware: no engine", !api->create_instance("", NULL));
    h.mapped_memory = map; api = move_plugin_init_v2(&h); u = api->create_instance("", NULL); ok("starts", u && api->api_version == 2);
    ok("silent until it is told", most(400, 30000) == 0);
    api->get_param(u, "usb", buf, sizeof buf); int l, r; float g; ok("but it measures what comes in, left and right", sscanf(buf, "%f %d %d", &g, &l, &r) == 3 && g == 0 && l > 29900 && r > 14900 && r < 15100);
    api->get_param(u, "usb", buf, sizeof buf); ok("asking starts anew", !strcmp(buf, "0.0000 0 0"));
    api->set_param(u, "usb", "0.1"); int a = most(1, 30000), b = most(40, 30000); ok("fades in, then a tenth", a < b && b > 2950 && b <= 3000);
    api->set_param(u, "usb", "1"); most(20, 30000); most(1, 30000); int same = 1; for (int i = 0; i < 256; i++) same &= out[i] == in[i]; ok("full: exactly what came in, both sides", same);
    in[0] = -32768; in[1] = 32767; api->render_block(u, out, 128); ok("the loudest values stay whole", out[0] == -32768 && out[1] == 32767);
    int worst = 0; api->set_param(u, "usb", "0"); for (int i = 0; i < 256; i++) in[i] = 20000;
    int last = 20000; for (int k = 0; k < 30; k++) { api->render_block(u, out, 128); for (int i = 0; i < 128; i++) { int d = abs(out[2 * i] - last); if (d > worst) worst = d; last = out[2 * i]; } }
    ok("fades out without a step", last == 0 && worst <= 11);
    const char *bad[] = { "nan", "-1", "", "loud", "-inf" }; for (int i = 0; i < 5; i++) { api->set_param(u, "usb", bad[i]); if (most(20, 30000)) ok(bad[i], 0); } ok("nonsense is silence", 1);
    api->set_param(u, "usb", "99"); ok("never louder than it came", most(40, 30000) <= 30000);
    api->set_param(u, "mfx:vol", "0"); ok("other settings change nothing", most(5, 30000) > 29000 && api->get_param(u, "status", buf, sizeof buf) == -1 && api->get_param(u, "usb", buf, 4) == -1);
    api->on_midi(u, (const uint8_t *)"\x90\x40\x40", 3, 0); api->destroy_instance(u); return 0;
}
