# SpiderMonkey multiplayer

Use the project's `org.jmonkeyengine:jme3-networking` dependency at the same version as the engine. The examples were checked against jMonkeyEngine `3.10.0-beta2`.

## Separate client, server, and protocol

Use a separate Java server application with a `main` entry point. Share a small protocol module containing message types, codecs, IDs, and protocol version between the server and the desktop/mobile clients. Run the authoritative simulation on the server and keep the server independent of graphics and audio initialization. If it needs jME application services, start an application with `com.jme3.system.JmeContext.Type.Headless`. Send input and requests from clients. Resolve movement, inventory, score, permissions, and match rules on the server. Derive the player identity from the authenticated connection. Validate message direction, sizes, value ranges, sequence or tick windows, and request rates. Hand received messages to the owning update thread. For the client scene graph, use `Application.enqueue(...)`. [Network factory](https://github.com/jMonkeyEngine/jmonkeyengine/blob/v3.10.0-beta2/jme3-networking/src/main/java/com/jme3/network/Network.java) · [JmeContext](https://github.com/jMonkeyEngine/jmonkeyengine/blob/v3.10.0-beta2/jme3-core/src/main/java/com/jme3/system/JmeContext.java)

| Transport | Use it for |
| --- | --- |
| Reliable TCP | Ordered events that must arrive, such as match setup, ready state, inventory changes, confirmed results, and full state for newly joined clients. `com.jme3.network.AbstractMessage` defaults to reliable. |
| Unreliable UDP | Replaceable snapshots, aim, or frequent input samples that tolerate loss and reordering. Use sequence or tick numbers and discard stale data. Configure UDP on both endpoints, then send with `message.setReliable(false)`. Keep datagrams small. |

Start with TCP only if latency and update volume allow it. Pass `-1` as the UDP port to both factory methods to disable UDP. In this mode SpiderMonkey routes fast messages over TCP. Reliability is a transport property. Both kinds of messages still need validation, and authentication or transport protection is a separate deployment decision. [AbstractMessage](https://github.com/jMonkeyEngine/jmonkeyengine/blob/v3.10.0-beta2/jme3-networking/src/main/java/com/jme3/network/AbstractMessage.java) · [DefaultClient](https://github.com/jMonkeyEngine/jmonkeyengine/blob/v3.10.0-beta2/jme3-networking/src/main/java/com/jme3/network/base/DefaultClient.java) · [DefaultServer](https://github.com/jMonkeyEngine/jmonkeyengine/blob/v3.10.0-beta2/jme3-networking/src/main/java/com/jme3/network/base/DefaultServer.java)

## Use explicit messages and register them on both endpoints

Use small `com.jme3.network.AbstractMessage` types and hand-written `com.jme3.network.serializing.Serializer` codecs. Avoid RMI, Java object streams, generic object payloads, and sending `Savable` or J3O across the network. Assign each message a stable, unique numeric ID. Add it to the shared registration method when you add a message. Review ID collisions with built-in records and other application messages. Give each codec a fixed schema or explicit size bounds and check the bytes remaining before reading fixed or variable data. Avoid allocations from unchecked network lengths. Register with `Serializer.registerClassForId(...)` and the explicit codec. This path needs no `@com.jme3.network.serializing.Serializable` annotation and skips automatic field serialization for these messages. [Serializer](https://github.com/jMonkeyEngine/jmonkeyengine/blob/v3.10.0-beta2/jme3-networking/src/main/java/com/jme3/network/serializing/Serializer.java)

```java
import com.jme3.network.AbstractMessage;
import com.jme3.network.serializing.Serializer;
import java.io.IOException;
import java.nio.ByteBuffer;

public final class GameProtocol {
    public static final String NAME = "ExampleGame";
    public static final int VERSION = 1;
    private static final short PLAYER_READY_ID = 1000;
    private static boolean registered;

    public static final class PlayerReady extends AbstractMessage {
        private final boolean ready;

        public PlayerReady(boolean ready) {
            this.ready = ready;
        }

        public boolean ready() {
            return ready;
        }
    }

    public static synchronized void registerMessages() {
        if (registered) {
            return;
        }
        if (Serializer.getSerializerRegistrations().stream()
                .anyMatch(registration -> registration.getId() == PLAYER_READY_ID)) {
            throw new IllegalStateException("PlayerReady message ID is already registered");
        }
        Serializer.setStrictRegistration(true);
        Serializer.registerClassForId(PLAYER_READY_ID, PlayerReady.class, new Serializer() {
            @Override
            public <T> T readObject(ByteBuffer data, Class<T> type) throws IOException {
                if (data.remaining() != 1) {
                    throw new IOException("PlayerReady must contain one byte");
                }
                byte value = data.get();
                if (value != 0 && value != 1) {
                    throw new IOException("Invalid ready flag");
                }
                return type.cast(new PlayerReady(value == 1));
            }

            @Override
            public void writeObject(ByteBuffer data, Object message) {
                data.put((byte) (((PlayerReady) message).ready() ? 1 : 0));
            }
        });
        Serializer.setReadOnly(true);
        registered = true;
    }
}
```

The default endpoints install serializer registration synchronization services. Disable them before either endpoint starts. On the server remove `com.jme3.network.service.serializer.ServerSerializerRegistrationsService`. On the client remove the service's listener for `com.jme3.network.message.SerializerRegistrationsMessage` **and** remove `com.jme3.network.service.serializer.ClientSerializerRegistrationsService`. In beta2, the service installs that listener during initialization and its teardown leaves the listener registered. Register the shared protocol locally on both endpoints after constructing them and before `start()`. Keep strict mode on and lock the JVM-wide registry after setup. Never reset or unlock it for an active connection. Use separate JVMs in tests to exercise both registries. [Client registration service](https://github.com/jMonkeyEngine/jmonkeyengine/blob/v3.10.0-beta2/jme3-networking/src/main/java/com/jme3/network/service/serializer/ClientSerializerRegistrationsService.java) · [Server registration service](https://github.com/jMonkeyEngine/jmonkeyengine/blob/v3.10.0-beta2/jme3-networking/src/main/java/com/jme3/network/service/serializer/ServerSerializerRegistrationsService.java)

```java
import com.jme3.network.Client;
import com.jme3.network.ClientStateListener;
import com.jme3.network.HostedConnection;
import com.jme3.network.MessageListener;
import com.jme3.network.Network;
import com.jme3.network.Server;
import com.jme3.network.message.SerializerRegistrationsMessage;
import com.jme3.network.service.serializer.ClientSerializerRegistrationsService;
import com.jme3.network.service.serializer.ServerSerializerRegistrationsService;
import java.io.IOException;

public final class GameEndpoints {
    public static Server startServer(int tcpPort, int udpPort,
            MessageListener<HostedConnection> onPlayerReady) throws IOException {
        Server server = Network.createServer(
                GameProtocol.NAME, GameProtocol.VERSION, tcpPort, udpPort);
        var services = server.getServices();
        var sync = services.getService(ServerSerializerRegistrationsService.class);
        if (sync != null) {
            services.removeService(sync);
        }

        GameProtocol.registerMessages();
        server.addMessageListener(onPlayerReady, GameProtocol.PlayerReady.class);
        server.start();
        return server;
    }

    public static Client startClient(String host, int tcpPort, int udpPort,
            ClientStateListener lifecycle) throws IOException {
        Client client = Network.connectToServer(
                GameProtocol.NAME, GameProtocol.VERSION, host, tcpPort, udpPort);
        var services = client.getServices();
        var sync = services.getService(ClientSerializerRegistrationsService.class);
        if (sync != null) {
            client.removeMessageListener(sync, SerializerRegistrationsMessage.class);
            services.removeService(sync);
        }

        GameProtocol.registerMessages();
        // Register typed listeners for server-to-client messages here.
        client.addClientStateListener(lifecycle);
        client.start();
        return client;
    }
}
```

Register messages in both directions the same way. Use `Server.addMessageListener(..., MessageType.class)` for requests from a `com.jme3.network.HostedConnection` and `Client.addMessageListener(..., MessageType.class)` for updates to the client. Begin gameplay traffic after the connection and any game-specific authentication are ready. Send with `Client.send(message)` and reply to one player with `HostedConnection.send(message)`. Keep the protocol name and version equal on both ends and bump the version when changing the wire contract incompatibly. Close the endpoints at shutdown. [Client](https://github.com/jMonkeyEngine/jmonkeyengine/blob/v3.10.0-beta2/jme3-networking/src/main/java/com/jme3/network/Client.java) · [Server](https://github.com/jMonkeyEngine/jmonkeyengine/blob/v3.10.0-beta2/jme3-networking/src/main/java/com/jme3/network/Server.java)

Manual codecs constrain application messages. The stock protocol still has engine decoders and can decode a packet before typed listener dispatch. Review the engine's registered decoders and connection limits before public deployment. Test loopback with separate processes, both configured transports, protocol version mismatch, late join, disconnect, and reconnect. Verify that updating or resending a message cannot apply an action twice. [SerializerMessageProtocol](https://github.com/jMonkeyEngine/jmonkeyengine/blob/v3.10.0-beta2/jme3-networking/src/main/java/com/jme3/network/base/protocol/SerializerMessageProtocol.java)
