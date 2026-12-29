package bitlock.mod;

import com.bitwig.extension.api.PlatformType;
import com.bitwig.extension.controller.*;
import com.bitwig.extension.controller.api.ControllerHost;
import java.util.UUID;

public class ModTestDefinition extends ControllerExtensionDefinition {
    @Override public String getName() { return "Modulation Test"; }
    @Override public String getAuthor() { return "Bitlock"; }
    @Override public String getVersion() { return "0.1"; }
    @Override public UUID getId() { return UUID.fromString("7d1f5a52-3c0e-4a8b-8f56-2b9d8b0c4e17"); }
    @Override public int getRequiredAPIVersion() { return 26; }
    @Override public String getHardwareVendor() { return "Generic"; }
    @Override public String getHardwareModel() { return "Modulation Test"; }
    @Override public int getNumMidiInPorts() { return 1; }
    @Override public int getNumMidiOutPorts() { return 0; }
    @Override public void listAutoDetectionMidiPortNames(AutoDetectionMidiPortNamesList l, PlatformType p) { l.add(new String[] { "Bitlock Mod Test" }, new String[0]); }
    @Override public ControllerExtension createInstance(ControllerHost host) { return new ModTest(this, host); }
}
