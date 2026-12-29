package bitlock.arrange;

import com.bitwig.extension.api.PlatformType;
import com.bitwig.extension.controller.*;
import com.bitwig.extension.controller.api.ControllerHost;
import java.util.UUID;

public class ArrangeTestDefinition extends ControllerExtensionDefinition {
    @Override public String getName() { return "Arrange Test"; }
    @Override public String getAuthor() { return "Bitlock"; }
    @Override public String getVersion() { return "0.1"; }
    @Override public UUID getId() { return UUID.fromString("b3f0c1de-5a27-4c0b-9d43-6e1f8a2c7b90"); }
    @Override public int getRequiredAPIVersion() { return 26; }
    @Override public String getHardwareVendor() { return "Generic"; }
    @Override public String getHardwareModel() { return "Arrange Test"; }
    @Override public int getNumMidiInPorts() { return 1; }
    @Override public int getNumMidiOutPorts() { return 0; }
    @Override public void listAutoDetectionMidiPortNames(AutoDetectionMidiPortNamesList l, PlatformType p) { l.add(new String[] { "Bitlock Arrange Test" }, new String[0]); }
    @Override public ControllerExtension createInstance(ControllerHost host) { return new ArrangeTest(this, host); }
}
