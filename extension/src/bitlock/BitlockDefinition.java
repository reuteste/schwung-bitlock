package bitlock;

import com.bitwig.extension.api.PlatformType;
import com.bitwig.extension.controller.*;
import com.bitwig.extension.controller.api.ControllerHost;
import java.util.UUID;

public class BitlockDefinition extends ControllerExtensionDefinition {
    private static final String[][] PORTS = { { "Ableton Move Standalone Port" }, { "Ableton Move (Standalone Port)" } };
    @Override public String getName() { return "Bitlock"; }
    @Override public String getAuthor() { return "Bitlock"; }
    @Override public String getVersion() { return "0.16.0"; }
    @Override public UUID getId() { return UUID.fromString("0f6f7a52-93b1-4c7e-8f0b-6b1f3a1d9c41"); }
    @Override public int getRequiredAPIVersion() { return 26; }
    /* only for the text search of the browser. Bitwig warns that such an extension may stop working after an update: without this line all but the search goes on as before, see Rack */
    @Override public boolean isUsingBetaAPI() { return true; }
    @Override public String getHardwareVendor() { return "Ableton"; }
    @Override public String getHardwareModel() { return "Move Bitlock"; }
    @Override public int getNumMidiInPorts() { return 1; }
    @Override public int getNumMidiOutPorts() { return 1; }
    @Override public void listAutoDetectionMidiPortNames(AutoDetectionMidiPortNamesList l, PlatformType p) {
        if (p == PlatformType.WINDOWS) {
            for (int i = 1; i < 10; i++) {
                String s = (i == 1 ? "" : i + "- ") + "Ableton Move MIDI";
                l.add(new String[] { "MIDIIN4 (" + s + ")" }, new String[] { "MIDIOUT4 (" + s + ")" });
            }
        }
        for (String[] n : PORTS) l.add(n, n);
    }
    @Override public ControllerExtension createInstance(ControllerHost host) { return new BitlockExtension(this, host); }
}
