package bitlock.spike;

import com.bitwig.extension.api.PlatformType;
import com.bitwig.extension.controller.*;
import com.bitwig.extension.controller.api.ControllerHost;
import java.util.UUID;

public class LockTestDefinition extends ControllerExtensionDefinition {
    @Override public String getName() { return "Lock Test"; }
    @Override public String getAuthor() { return "Bitlock"; }
    @Override public String getVersion() { return "0.1"; }
    @Override public UUID getId() { return UUID.fromString("5b6d0c1e-7a44-4a0e-9d53-3c1b2f60a8e1"); }
    @Override public int getRequiredAPIVersion() { return 26; }
    @Override public String getHardwareVendor() { return "Generic"; }
    @Override public String getHardwareModel() { return "Lock Test"; }
    @Override public int getNumMidiInPorts() { return 0; }
    @Override public int getNumMidiOutPorts() { return 0; }
    @Override public void listAutoDetectionMidiPortNames(AutoDetectionMidiPortNamesList l, PlatformType p) { }
    @Override public ControllerExtension createInstance(ControllerHost host) { return new LockTest(this, host); }
}
